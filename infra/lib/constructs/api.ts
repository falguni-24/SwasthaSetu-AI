import * as path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import { Construct } from 'constructs';

export interface ApiConstructProps {
  userPool: cognito.UserPool;
  table: dynamodb.Table;
  uploadBucket: s3.Bucket;
  audioBucket: s3.Bucket;
  kmsKey: kms.Key;
  eventBus: events.EventBus;
  approvalStateMachine: sfn.StateMachine;
  allowedOrigins: string[];
}

export class ApiConstruct extends Construct {
  public readonly restApi: apigw.RestApi;

  constructor(scope: Construct, id: string, props: ApiConstructProps) {
    super(scope, id);

    const backendRoot = path.resolve(__dirname, '../../../backend/src/api');

    const commonEnv = {
      TABLE_NAME: props.table.tableName,
      UPLOAD_BUCKET_NAME: props.uploadBucket.bucketName,
      AUDIO_BUCKET_NAME: props.audioBucket.bucketName,
      KMS_KEY_ARN: props.kmsKey.keyArn,
      EVENT_BUS_NAME: props.eventBus.eventBusName,
      DISCHARGE_APPROVAL_SM_ARN: props.approvalStateMachine.stateMachineArn,
      HEALTHLAKE_DATASTORE_ID: process.env.HEALTHLAKE_DATASTORE_ID ?? '',
      QUICKSIGHT_DASHBOARD_ID: process.env.QUICKSIGHT_DASHBOARD_ID ?? '',
      QUICKSIGHT_USER_ARN: process.env.QUICKSIGHT_USER_ARN ?? '',
      BEDROCK_MODEL_ID:
        process.env.BEDROCK_MODEL_ID ??
        'us.anthropic.claude-3-5-haiku-20241022-v1:0',
      SCHEDULER_GROUP_NAME: 'dischargesathi-reminders',
      ALLOWED_ORIGINS: props.allowedOrigins.join(','),
      LOCAL_DEMO_MODE: 'false',
    };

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

    const healthFn = new NodejsFunction(this, 'HealthFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(backendRoot, 'health.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
      logGroup: makeLogGroup('HealthFn'),
      environment: commonEnv,
      bundling,
    });

    const profileFn = new NodejsFunction(this, 'ProfileFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(backendRoot, 'profile.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
      logGroup: makeLogGroup('ProfileFn'),
      environment: commonEnv,
      bundling,
    });

    props.table.grantReadWriteData(profileFn);
    props.uploadBucket.grantDelete(profileFn);
    props.audioBucket.grantDelete(profileFn);
    props.kmsKey.grantEncryptDecrypt(profileFn);

    const summariesFn = new NodejsFunction(this, 'SummariesFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(backendRoot, 'summaries.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(20),
      memorySize: 256,
      logGroup: makeLogGroup('SummariesFn'),
      environment: commonEnv,
      bundling,
    });

    props.table.grantReadWriteData(summariesFn);
    props.uploadBucket.grantReadWrite(summariesFn);
    props.audioBucket.grantRead(summariesFn);
    props.audioBucket.grantDelete(summariesFn);
    props.kmsKey.grantEncryptDecrypt(summariesFn);
    props.eventBus.grantPutEventsTo(summariesFn);
    summariesFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['scheduler:DeleteSchedule'],
        resources: ['*'],
      })
    );

    this.restApi = new apigw.RestApi(this, 'DischargeSathiApi', {
      restApiName: 'DischargeSathiApi',
      description: 'Authenticated REST API for DischargeSathi (no PHI logged in access logs)',
      deployOptions: {
        stageName: 'prod',
        throttlingRateLimit: 50,
        throttlingBurstLimit: 100,
        metricsEnabled: true,
        dataTraceEnabled: false, // Never log request/response PHI payloads
      },
      defaultCorsPreflightOptions: {
        allowOrigins: props.allowedOrigins,
        allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowHeaders: ['Content-Type', 'Authorization', 'X-Demo-User'],
      },
    });

    const authorizer = new apigw.CognitoUserPoolsAuthorizer(
      this,
      'CognitoAuthorizer',
      {
        cognitoUserPools: [props.userPool],
      }
    );

    const healthRes = this.restApi.root.addResource('health');
    healthRes.addMethod('GET', new apigw.LambdaIntegration(healthFn));

    const meRes = this.restApi.root.addResource('me');
    const authOptions: apigw.MethodOptions = {
      authorizer,
      authorizationType: apigw.AuthorizationType.COGNITO,
    };
    meRes.addMethod('GET', new apigw.LambdaIntegration(profileFn), authOptions);
    meRes.addMethod('PUT', new apigw.LambdaIntegration(profileFn), authOptions);
    meRes
      .addResource('data')
      .addMethod('DELETE', new apigw.LambdaIntegration(profileFn), authOptions);

    const summariesRes = this.restApi.root.addResource('summaries');
    summariesRes.addMethod('GET', new apigw.LambdaIntegration(summariesFn), authOptions);

    const uploadUrlRes = summariesRes.addResource('upload-url');
    uploadUrlRes.addMethod('POST', new apigw.LambdaIntegration(summariesFn), authOptions);

    const summaryIdRes = summariesRes.addResource('{summaryId}');
    summaryIdRes.addMethod('GET', new apigw.LambdaIntegration(summariesFn), authOptions);
    summaryIdRes.addMethod('DELETE', new apigw.LambdaIntegration(summariesFn), authOptions);

    const processRes = summaryIdRes.addResource('process');
    processRes.addMethod('POST', new apigw.LambdaIntegration(summariesFn), authOptions);

    summaryIdRes
      .addResource('extracted')
      .addMethod('PUT', new apigw.LambdaIntegration(summariesFn), authOptions);

    const chatFn = new NodejsFunction(this, 'ChatFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(backendRoot, 'chat.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
      logGroup: makeLogGroup('ChatFn'),
      environment: commonEnv,
      bundling,
    });
    props.table.grantReadWriteData(chatFn);
    props.kmsKey.grantEncryptDecrypt(chatFn);
    chatFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: ['*'],
      })
    );

    const chatRes = summaryIdRes.addResource('chat');
    chatRes.addMethod('GET', new apigw.LambdaIntegration(chatFn), authOptions);
    chatRes.addMethod('POST', new apigw.LambdaIntegration(chatFn), authOptions);

    const clinicFn = new NodejsFunction(this, 'ClinicFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(backendRoot, 'clinic.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(20),
      memorySize: 256,
      logGroup: makeLogGroup('ClinicFn'),
      environment: commonEnv,
      bundling,
    });
    props.table.grantReadWriteData(clinicFn);
    props.kmsKey.grantEncryptDecrypt(clinicFn);
    props.eventBus.grantPutEventsTo(clinicFn);

    const clinicRes = this.restApi.root.addResource('clinic');
    clinicRes
      .addResource('dashboard')
      .addMethod('GET', new apigw.LambdaIntegration(clinicFn), authOptions);
    clinicRes
      .addResource('summaries')
      .addResource('{summaryId}')
      .addResource('verify')
      .addMethod('POST', new apigw.LambdaIntegration(clinicFn), authOptions);

    const dosesFn = new NodejsFunction(this, 'DosesFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.join(backendRoot, 'doses.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(15),
      memorySize: 256,
      logGroup: makeLogGroup('DosesFn'),
      environment: commonEnv,
      bundling,
    });
    props.table.grantReadWriteData(dosesFn);
    props.kmsKey.grantEncryptDecrypt(dosesFn);
    props.eventBus.grantPutEventsTo(dosesFn);

    const dosesRes = this.restApi.root.addResource('doses');
    dosesRes.addMethod('GET', new apigw.LambdaIntegration(dosesFn), authOptions);
    const doseIdRes = dosesRes.addResource('{doseId}');
    doseIdRes
      .addResource('take')
      .addMethod('POST', new apigw.LambdaIntegration(dosesFn), authOptions);
    doseIdRes
      .addResource('simulate-missed')
      .addMethod('POST', new apigw.LambdaIntegration(dosesFn), authOptions);

    const notificationsRes = this.restApi.root.addResource('notifications');
    notificationsRes.addMethod(
      'GET',
      new apigw.LambdaIntegration(dosesFn),
      authOptions
    );
    notificationsRes
      .addResource('mark-all-read')
      .addMethod('POST', new apigw.LambdaIntegration(dosesFn), authOptions);
    notificationsRes
      .addResource('{notificationId}')
      .addResource('read')
      .addMethod('PATCH', new apigw.LambdaIntegration(dosesFn), authOptions);

    const apptsRes = this.restApi.root.addResource('appointments');
    apptsRes.addMethod('GET', new apigw.LambdaIntegration(dosesFn), authOptions);
    apptsRes.addMethod('POST', new apigw.LambdaIntegration(dosesFn), authOptions);
    const apptIdRes = apptsRes.addResource('{appointmentId}');
    apptIdRes
      .addResource('complete')
      .addMethod('POST', new apigw.LambdaIntegration(dosesFn), authOptions);
    apptIdRes
      .addResource('miss')
      .addMethod('POST', new apigw.LambdaIntegration(dosesFn), authOptions);

    const makeLambda = (idName: string, file: string, timeoutSec = 20) => {
      const fn = new NodejsFunction(this, idName, {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.join(backendRoot, file),
        handler: 'handler',
        timeout: cdk.Duration.seconds(timeoutSec),
        memorySize: 256,
        logGroup: makeLogGroup(`${idName}Lg`),
        environment: commonEnv,
        bundling,
      });
      props.table.grantReadWriteData(fn);
      props.kmsKey.grantEncryptDecrypt(fn);
      return fn;
    };

    const workflowFn = makeLambda('WorkflowApiFunction', 'workflow.ts');
    props.approvalStateMachine.grantStartExecution(workflowFn);
    props.eventBus.grantPutEventsTo(workflowFn);
    const workflowRes = this.restApi.root.addResource('workflow');
    workflowRes.addMethod('GET', new apigw.LambdaIntegration(workflowFn), authOptions);
    workflowRes.addMethod('POST', new apigw.LambdaIntegration(workflowFn), authOptions);
    workflowRes
      .addResource('{workflowId}')
      .addResource('advance')
      .addMethod('POST', new apigw.LambdaIntegration(workflowFn), authOptions);

    const patientCareFn = makeLambda('PatientCareFunction', 'patientCare.ts');
    props.eventBus.grantPutEventsTo(patientCareFn);
    for (const pathName of [
      'consent',
      'audit-logs',
      'recovery-updates',
      'feedback',
      'events',
    ]) {
      const res = this.restApi.root.addResource(pathName);
      res.addMethod('GET', new apigw.LambdaIntegration(patientCareFn), authOptions);
      if (pathName === 'consent') {
        res.addMethod('PUT', new apigw.LambdaIntegration(patientCareFn), authOptions);
      } else if (pathName !== 'audit-logs' && pathName !== 'events') {
        res.addMethod('POST', new apigw.LambdaIntegration(patientCareFn), authOptions);
      }
    }
    const consultsRes = this.restApi.root.addResource('consultations');
    consultsRes.addMethod('GET', new apigw.LambdaIntegration(patientCareFn), authOptions);
    consultsRes.addMethod('POST', new apigw.LambdaIntegration(patientCareFn), authOptions);
    consultsRes
      .addResource('{consultationId}')
      .addMethod('PATCH', new apigw.LambdaIntegration(patientCareFn), authOptions);

    const analyticsFn = makeLambda('AnalyticsFunction', 'analytics.ts');
    analyticsFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['quicksight:GenerateEmbedUrlForRegisteredUser'],
        resources: ['*'],
      })
    );
    this.restApi.root
      .addResource('analytics')
      .addMethod('GET', new apigw.LambdaIntegration(analyticsFn), authOptions);

    const monitoringFn = makeLambda('MonitoringApiFunction', 'monitoring.ts');
    monitoringFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['cloudwatch:GetMetricData', 'cloudwatch:DescribeAlarms'],
        resources: ['*'],
      })
    );
    this.restApi.root
      .addResource('system')
      .addResource('health')
      .addMethod('GET', new apigw.LambdaIntegration(monitoringFn), authOptions);

    const fhirFn = makeLambda('FhirApiFunction', 'fhir.ts');
    fhirFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'healthlake:DescribeFHIRDatastore',
          'healthlake:CreateResource',
          'healthlake:ReadResource',
        ],
        resources: ['*'],
      })
    );
    const fhirRes = this.restApi.root.addResource('fhir');
    fhirRes
      .addResource('bundle')
      .addMethod('GET', new apigw.LambdaIntegration(fhirFn), authOptions);
    fhirRes
      .addResource('sync')
      .addMethod('POST', new apigw.LambdaIntegration(fhirFn), authOptions);
  }
}

