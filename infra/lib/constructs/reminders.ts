import * as path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as scheduler from 'aws-cdk-lib/aws-scheduler';
import { Construct } from 'constructs';

export interface RemindersConstructProps {
  table: dynamodb.Table;
  kmsKey: kms.Key;
}

export class RemindersConstruct extends Construct {
  public readonly scheduleGroupName = 'dischargesathi-reminders';
  public readonly reminderDispatcherFn: NodejsFunction;
  public readonly schedulerInvokeRole: iam.Role;

  constructor(scope: Construct, id: string, props: RemindersConstructProps) {
    super(scope, id);

    new scheduler.CfnScheduleGroup(this, 'ScheduleGroup', {
      name: this.scheduleGroupName,
    });

    const logGroup = new logs.LogGroup(this, 'ReminderDispatcherLogGroup', {
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    this.reminderDispatcherFn = new NodejsFunction(
      this,
      'ReminderDispatcherFunction',
      {
        runtime: lambda.Runtime.NODEJS_24_X,
        entry: path.resolve(
          __dirname,
          '../../../backend/src/scheduler/reminderDispatcher.ts'
        ),
        handler: 'handler',
        timeout: cdk.Duration.seconds(20),
        memorySize: 256,
        logGroup,
        environment: {
          TABLE_NAME: props.table.tableName,
          SES_FROM_EMAIL: process.env.SES_FROM_EMAIL ?? 'noreply@example.com',
          LOCAL_DEMO_MODE: 'false',
        },
        bundling: {
          minify: true,
          sourceMap: false,
          target: 'node24',
          externalModules: ['@aws-sdk/*'],
          forceDockerBundling: false,
        },
      }
    );

    props.table.grantReadData(this.reminderDispatcherFn);
    props.kmsKey.grantEncryptDecrypt(this.reminderDispatcherFn);

    this.reminderDispatcherFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['sns:Publish'],
        resources: ['*'], // Direct SMS phone number publishing requires resource '*' in SNS
      })
    );
    this.reminderDispatcherFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ses:SendEmail', 'ses:SendRawEmail'],
        resources: ['*'],
      })
    );

    this.schedulerInvokeRole = new iam.Role(this, 'SchedulerInvokeRole', {
      assumedBy: new iam.ServicePrincipal('scheduler.amazonaws.com'),
    });
    this.reminderDispatcherFn.grantInvoke(this.schedulerInvokeRole);
  }
}

