import * as path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import { Construct } from 'constructs';

export interface DischargeApprovalWorkflowProps {
  table: dynamodb.Table;
  kmsKey: kms.Key;
  eventBus: events.EventBus;
}

export class DischargeApprovalWorkflowConstruct extends Construct {
  public readonly stateMachine: sfn.StateMachine;

  constructor(
    scope: Construct,
    id: string,
    props: DischargeApprovalWorkflowProps
  ) {
    super(scope, id);

    const entry = path.resolve(
      __dirname,
      '../../../backend/src/workflow/dischargeApprovalSteps.ts'
    );
    const bundling: Partial<import('aws-cdk-lib/aws-lambda-nodejs').BundlingOptions> = {
      minify: true,
      sourceMap: false,
      target: 'node24',
      externalModules: ['@aws-sdk/*'],
      forceDockerBundling: false,
    };

    const env = {
      TABLE_NAME: props.table.tableName,
      EVENT_BUS_NAME: props.eventBus.eventBusName,
      SES_FROM_EMAIL: process.env.SES_FROM_EMAIL ?? 'noreply@example.com',
      LOCAL_DEMO_MODE: 'false',
    };

    const makeStepFn = (name: string, handlerName: string) => {
      const logGroup = new logs.LogGroup(this, `${name}LogGroup`, {
        retention: logs.RetentionDays.ONE_WEEK,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      });
      const fn = new NodejsFunction(this, name, {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry,
        handler: handlerName,
        timeout: cdk.Duration.seconds(30),
        memorySize: 256,
        logGroup,
        environment: env,
        bundling,
      });
      props.table.grantReadWriteData(fn);
      props.kmsKey.grantEncryptDecrypt(fn);
      props.eventBus.grantPutEventsTo(fn);
      fn.addToRolePolicy(
        new iam.PolicyStatement({
          actions: ['sns:Publish', 'ses:SendEmail', 'ses:SendRawEmail'],
          resources: ['*'],
        })
      );
      return fn;
    };

    const genSummaryFn = makeStepFn(
      'GenerateDigitalSummaryFn',
      'generateSummaryLambdaHandler'
    );
    const notifyFn = makeStepFn(
      'NotifyPatientDischargedFn',
      'notifyPatientLambdaHandler'
    );
    const activateFn = makeStepFn(
      'ActivateRecoveryTrackingFn',
      'activateRecoveryLambdaHandler'
    );

    const definition = new tasks.LambdaInvoke(this, 'Stage6GenerateDigitalSummary', {
      lambdaFunction: genSummaryFn,
      outputPath: '$.Payload',
    })
      .next(
        new tasks.LambdaInvoke(this, 'Stage7NotifyPatientDischarged', {
          lambdaFunction: notifyFn,
          outputPath: '$.Payload',
        })
      )
      .next(
        new tasks.LambdaInvoke(this, 'Stage8ActivateRecoveryTracking', {
          lambdaFunction: activateFn,
          outputPath: '$.Payload',
        })
      );

    this.stateMachine = new sfn.StateMachine(
      this,
      'DischargeApprovalStateMachine',
      {
        stateMachineName: 'DischargeSathiApprovalWorkflow',
        definitionBody: sfn.DefinitionBody.fromChainable(definition),
        timeout: cdk.Duration.minutes(5),
      }
    );
  }
}

