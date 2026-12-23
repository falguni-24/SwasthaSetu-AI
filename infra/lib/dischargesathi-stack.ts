import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { ApiConstruct } from './constructs/api';
import { AuthConstruct } from './constructs/auth';
import { DischargeApprovalWorkflowConstruct } from './constructs/dischargeApprovalWorkflow';
import { EventsConstruct } from './constructs/events';
import { HostingConstruct } from './constructs/hosting';
import { MonitoringConstruct } from './constructs/monitoring';
import { RemindersConstruct } from './constructs/reminders';
import { SecurityConstruct } from './constructs/security';
import { StorageConstruct } from './constructs/storage';
import { WorkflowConstruct } from './constructs/workflow';

export interface DischargeSathiStackProps extends cdk.StackProps {
  allowedOriginsRaw?: string;
}

export class DischargeSathiStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: DischargeSathiStackProps = {}) {
    super(scope, id, props);

    const security = new SecurityConstruct(this, 'Security', {
      allowedOriginsRaw: props.allowedOriginsRaw,
    });

    const storage = new StorageConstruct(this, 'Storage', {
      kmsKey: security.kmsKey,
      allowedOrigins: security.allowedOrigins,
    });

    const auth = new AuthConstruct(this, 'Auth');

    const events = new EventsConstruct(this, 'Events', {
      table: storage.table,
      kmsKey: security.kmsKey,
    });

    const approvalWorkflow = new DischargeApprovalWorkflowConstruct(
      this,
      'DischargeApprovalWorkflow',
      {
        table: storage.table,
        kmsKey: security.kmsKey,
        eventBus: events.eventBus,
      }
    );

    const api = new ApiConstruct(this, 'Api', {
      userPool: auth.userPool,
      table: storage.table,
      uploadBucket: storage.uploadBucket,
      audioBucket: storage.audioBucket,
      kmsKey: security.kmsKey,
      eventBus: events.eventBus,
      approvalStateMachine: approvalWorkflow.stateMachine,
      allowedOrigins: security.allowedOrigins,
    });

    const reminders = new RemindersConstruct(this, 'Reminders', {
      table: storage.table,
      kmsKey: security.kmsKey,
    });

    const workflow = new WorkflowConstruct(this, 'Workflow', {
      uploadBucket: storage.uploadBucket,
      audioBucket: storage.audioBucket,
      table: storage.table,
      kmsKey: security.kmsKey,
      scheduleGroupName: reminders.scheduleGroupName,
      reminderDispatcherArn: reminders.reminderDispatcherFn.functionArn,
      schedulerInvokeRole: reminders.schedulerInvokeRole,
    });

    const hosting = new HostingConstruct(this, 'Hosting', {
      apiEndpoint: api.restApi.url,
      userPoolId: auth.userPool.userPoolId,
      userPoolClientId: auth.userPoolClient.userPoolClientId,
      region: cdk.Stack.of(this).region,
    });

    new MonitoringConstruct(this, 'Monitoring', {
      restApi: api.restApi,
      stateMachine: workflow.stateMachine,
      kmsKey: security.kmsKey,
      eventsDlq: events.eventsDlq,
    });

    new cdk.CfnOutput(this, 'ApiEndpoint', { value: api.restApi.url });
    new cdk.CfnOutput(this, 'UserPoolId', { value: auth.userPool.userPoolId });
    new cdk.CfnOutput(this, 'UserPoolClientId', {
      value: auth.userPoolClient.userPoolClientId,
    });
    new cdk.CfnOutput(this, 'UploadBucketName', {
      value: storage.uploadBucket.bucketName,
    });
    new cdk.CfnOutput(this, 'AudioBucketName', {
      value: storage.audioBucket.bucketName,
    });
    new cdk.CfnOutput(this, 'TableName', { value: storage.table.tableName });
    new cdk.CfnOutput(this, 'KmsKeyArn', { value: security.kmsKey.keyArn });
    new cdk.CfnOutput(this, 'AmplifyAppId', { value: hosting.appId });
    new cdk.CfnOutput(this, 'StateMachineArn', {
      value: workflow.stateMachine.stateMachineArn,
    });
    new cdk.CfnOutput(this, 'ApprovalStateMachineArn', {
      value: approvalWorkflow.stateMachine.stateMachineArn,
    });
    new cdk.CfnOutput(this, 'EventBusName', {
      value: events.eventBus.eventBusName,
    });
    new cdk.CfnOutput(this, 'EventsQueueUrl', {
      value: events.eventsQueue.queueUrl,
    });
    new cdk.CfnOutput(this, 'AmplifyUrl', {
      value: `https://${hosting.branchName}.${hosting.defaultDomain}`,
    });
  }
}

