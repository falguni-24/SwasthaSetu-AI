import * as path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { Construct } from 'constructs';

export interface EventsConstructProps {
  table: dynamodb.Table;
  kmsKey: kms.Key;
}

export class EventsConstruct extends Construct {
  public readonly eventBus: events.EventBus;
  public readonly eventsQueue: sqs.Queue;
  public readonly eventsDlq: sqs.Queue;
  public readonly consumerFn: NodejsFunction;

  constructor(scope: Construct, id: string, props: EventsConstructProps) {
    super(scope, id);

    this.eventBus = new events.EventBus(this, 'DischargeSathiEventBus', {
      eventBusName: 'DischargeSathiPatientEvents',
    });

    this.eventsDlq = new sqs.Queue(this, 'DischargeEventsDLQ', {
      encryption: sqs.QueueEncryption.KMS,
      encryptionMasterKey: props.kmsKey,
      retentionPeriod: cdk.Duration.days(14),
      enforceSSL: true,
    });

    this.eventsQueue = new sqs.Queue(this, 'DischargeEventsQueue', {
      encryption: sqs.QueueEncryption.KMS,
      encryptionMasterKey: props.kmsKey,
      visibilityTimeout: cdk.Duration.seconds(60),
      enforceSSL: true,
      deadLetterQueue: {
        queue: this.eventsDlq,
        maxReceiveCount: 3,
      },
    });

    const logGroup = new logs.LogGroup(this, 'SqsConsumerLogGroup', {
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    this.consumerFn = new NodejsFunction(this, 'SqsEventConsumerFunction', {
      runtime: lambda.Runtime.NODEJS_24_X,
      entry: path.resolve(__dirname, '../../../backend/src/events/sqsConsumer.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(30),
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
    });

    props.table.grantReadWriteData(this.consumerFn);
    props.kmsKey.grantEncryptDecrypt(this.consumerFn);
    this.consumerFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['sns:Publish', 'ses:SendEmail', 'ses:SendRawEmail'],
        resources: ['*'],
      })
    );

    this.consumerFn.addEventSource(
      new SqsEventSource(this.eventsQueue, {
        batchSize: 5,
      })
    );

    new events.Rule(this, 'PatientLifecycleEventsRule', {
      eventBus: this.eventBus,
      eventPattern: {
        source: ['dischargesathi.api', 'dischargesathi.workflow'],
        detailType: [
          'DischargeApproved',
          'DocumentUploaded',
          'DoctorVerificationCompleted',
          'FollowUpScheduled',
          'AppointmentMissed',
          'RecoveryUpdateSubmitted',
        ],
      },
      targets: [new targets.SqsQueue(this.eventsQueue)],
    });
  }
}

