import * as path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import { Construct } from 'constructs';

export interface WorkflowConstructProps {
  uploadBucket: s3.Bucket;
  audioBucket: s3.Bucket;
  table: dynamodb.Table;
  kmsKey: kms.Key;
  scheduleGroupName: string;
  reminderDispatcherArn: string;
  schedulerInvokeRole: iam.Role;
}

export class WorkflowConstruct extends Construct {
  public readonly stateMachine: sfn.StateMachine;

  constructor(scope: Construct, id: string, props: WorkflowConstructProps) {
    super(scope, id);

    const workflowRoot = path.resolve(__dirname, '../../../backend/src/workflow');
    const bundling: Partial<import('aws-cdk-lib/aws-lambda-nodejs').BundlingOptions> = {
      minify: true,
      sourceMap: false,
      target: 'node24',
      externalModules: ['@aws-sdk/*'],
      forceDockerBundling: false,
    };

    const makeLogGroup = (name: string) =>
      new logs.LogGroup(this, `${name}LogGroup`, {
        retention: logs.RetentionDays.ONE_WEEK,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      });

    const commonDbEnv = {
      TABLE_NAME: props.table.tableName,
      LOCAL_DEMO_MODE: 'false',
    };

    const ocrFn = new NodejsFunction(this, 'OcrTextractFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(workflowRoot, 'ocrTextract.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(90),
      memorySize: 512,
      logGroup: makeLogGroup('OcrTextractFn'),
      bundling,
    });
    props.uploadBucket.grantRead(ocrFn);
    props.kmsKey.grantDecrypt(ocrFn);
    ocrFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'textract:DetectDocumentText',
          'textract:StartDocumentTextDetection',
          'textract:GetDocumentTextDetection',
        ],
        resources: ['*'],
      })
    );

    const comprehendFn = new NodejsFunction(this, 'ComprehendMedicalFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(workflowRoot, 'comprehendMedical.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(45),
      memorySize: 512,
      logGroup: makeLogGroup('ComprehendFn'),
      environment: {
        COMPREHEND_MEDICAL_REGION: process.env.AWS_REGION ?? 'us-east-1',
      },
      bundling,
    });
    comprehendFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['comprehendmedical:DetectEntitiesV2'],
        resources: ['*'],
      })
    );

    const bedrockFn = new NodejsFunction(this, 'BedrockPlanFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(workflowRoot, 'bedrockPlan.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(60),
      memorySize: 512,
      logGroup: makeLogGroup('BedrockPlanFn'),
      environment: {
        BEDROCK_MODEL_ID:
          process.env.BEDROCK_MODEL_ID ??
          'us.anthropic.claude-3-5-haiku-20241022-v1:0',
      },
      bundling,
    });
    bedrockFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'bedrock:InvokeModel',
          'bedrock:InvokeModelWithResponseStream',
          'aws-marketplace:ViewSubscriptions',
        ],
        resources: ['*'],
      })
    );

    const translatePollyFn = new NodejsFunction(this, 'TranslateAndPollyFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(workflowRoot, 'translateAndPolly.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(60),
      memorySize: 512,
      logGroup: makeLogGroup('TranslatePollyFn'),
      environment: {
        AUDIO_BUCKET_NAME: props.audioBucket.bucketName,
        KMS_KEY_ARN: props.kmsKey.keyArn,
        POLLY_VOICE_EN: process.env.POLLY_VOICE_EN ?? 'Kajal',
        POLLY_VOICE_HI: process.env.POLLY_VOICE_HI ?? 'Kajal',
      },
      bundling,
    });
    props.audioBucket.grantPut(translatePollyFn);
    props.kmsKey.grantEncryptDecrypt(translatePollyFn);
    translatePollyFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['translate:TranslateText', 'polly:SynthesizeSpeech'],
        resources: ['*'],
      })
    );

    const savePlanFn = new NodejsFunction(this, 'SaveRecoveryPlanFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(workflowRoot, 'saveRecoveryPlan.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(20),
      memorySize: 256,
      logGroup: makeLogGroup('SaveRecoveryPlanFn'),
      environment: commonDbEnv,
      bundling,
    });
    props.table.grantReadWriteData(savePlanFn);
    props.kmsKey.grantEncryptDecrypt(savePlanFn);

    const markFailedFn = new NodejsFunction(this, 'MarkFailedFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(workflowRoot, 'markFailed.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(15),
      memorySize: 256,
      logGroup: makeLogGroup('MarkFailedFn'),
      environment: commonDbEnv,
      bundling,
    });
    props.table.grantReadWriteData(markFailedFn);
    props.kmsKey.grantEncryptDecrypt(markFailedFn);

    const markFailedTask = new tasks.LambdaInvoke(this, 'MarkSummaryFailed', {
      lambdaFunction: markFailedFn,
      outputPath: '$.Payload',
    });

    const extractOcrTask = new tasks.LambdaInvoke(this, 'ExtractTextWithTextract', {
      lambdaFunction: ocrFn,
      payload: sfn.TaskInput.fromObject({
        's3Bucket.$': '$.detail.bucket.name',
        's3Key.$': '$.detail.object.key',
        'summaryId.$': "States.ArrayGetItem(States.StringSplit($.detail.object.key, '/'), 2)",
        'patientId.$': "States.ArrayGetItem(States.StringSplit($.detail.object.key, '/'), 1)",
      }),
      outputPath: '$.Payload',
    }).addCatch(markFailedTask, { resultPath: '$.errorInfo' });

    const comprehendTask = new tasks.LambdaInvoke(this, 'ExtractEntitiesComprehend', {
      lambdaFunction: comprehendFn,
      outputPath: '$.Payload',
    }).addCatch(markFailedTask, { resultPath: '$.errorInfo' });

    const bedrockTask = new tasks.LambdaInvoke(this, 'GeneratePlainPlanBedrock', {
      lambdaFunction: bedrockFn,
      outputPath: '$.Payload',
    }).addCatch(markFailedTask, { resultPath: '$.errorInfo' });

    const translatePollyTask = new tasks.LambdaInvoke(this, 'TranslateAndPollyVoice', {
      lambdaFunction: translatePollyFn,
      outputPath: '$.Payload',
    }).addCatch(markFailedTask, { resultPath: '$.errorInfo' });

    const savePlanTask = new tasks.LambdaInvoke(this, 'SaveRecoveryPlanDynamo', {
      lambdaFunction: savePlanFn,
      outputPath: '$.Payload',
    }).addCatch(markFailedTask, { resultPath: '$.errorInfo' });

    const scheduleRemindersFn = new NodejsFunction(
      this,
      'ScheduleRemindersFunction',
      {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.join(workflowRoot, 'scheduleReminders.ts'),
        handler: 'handler',
        timeout: cdk.Duration.seconds(30),
        memorySize: 256,
        logGroup: makeLogGroup('ScheduleRemindersFn'),
        environment: {
          SCHEDULER_GROUP_NAME: props.scheduleGroupName,
          REMINDER_LAMBDA_ARN: props.reminderDispatcherArn,
          SCHEDULER_ROLE_ARN: props.schedulerInvokeRole.roleArn,
        },
        bundling,
      }
    );
    scheduleRemindersFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['scheduler:CreateSchedule', 'scheduler:DeleteSchedule'],
        resources: ['*'],
      })
    );
    props.schedulerInvokeRole.grantPassRole(scheduleRemindersFn.grantPrincipal);

    const scheduleRemindersTask = new tasks.LambdaInvoke(
      this,
      'ScheduleMedicationReminders',
      {
        lambdaFunction: scheduleRemindersFn,
        outputPath: '$.Payload',
      }
    ).addCatch(markFailedTask, { resultPath: '$.errorInfo' });

    const definition = extractOcrTask
      .next(comprehendTask)
      .next(bedrockTask)
      .next(translatePollyTask)
      .next(savePlanTask)
      .next(scheduleRemindersTask);

    this.stateMachine = new sfn.StateMachine(this, 'DischargeProcessingStateMachine', {
      stateMachineName: 'DischargeSathiProcessingPipeline',
      definitionBody: sfn.DefinitionBody.fromChainable(definition),
      timeout: cdk.Duration.minutes(10),
    });

    new events.Rule(this, 'UploadCreatedPipelineRule', {
      eventPattern: {
        source: ['aws.s3'],
        detailType: ['Object Created'],
        detail: {
          bucket: { name: [props.uploadBucket.bucketName] },
          object: { key: [{ prefix: 'uploads/' }] },
        },
      },
      targets: [new targets.SfnStateMachine(this.stateMachine)],
    });
  }
}
