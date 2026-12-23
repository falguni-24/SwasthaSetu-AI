import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cw_actions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import { Construct } from 'constructs';

export interface MonitoringConstructProps {
  restApi: apigw.RestApi;
  stateMachine: sfn.StateMachine;
  kmsKey: kms.Key;
  eventsDlq?: sqs.Queue;
}

export class MonitoringConstruct extends Construct {
  public readonly dashboard: cloudwatch.Dashboard;
  public readonly opsAlertsTopic: sns.Topic;

  constructor(scope: Construct, id: string, props: MonitoringConstructProps) {
    super(scope, id);

    this.opsAlertsTopic = new sns.Topic(this, 'OpsAlertsTopic', {
      topicName: 'DischargeSathiOpsAlerts',
      masterKey: props.kmsKey,
    });

    const api5xxMetric = props.restApi.metricServerError({
      statistic: 'Sum',
    });
    const api4xxMetric = props.restApi.metricClientError({
      statistic: 'Sum',
    });
    const apiLatencyMetric = props.restApi.metricLatency({
      statistic: 'Average',
    });
    const sfnFailedMetric = props.stateMachine.metricFailed({
      statistic: 'Sum',
    });
    const sfnSucceededMetric = props.stateMachine.metricSucceeded({
      statistic: 'Sum',
    });

    const sfnFailedAlarm = new cloudwatch.Alarm(this, 'PipelineFailureAlarm', {
      alarmName: 'DischargeSathi-Pipeline-Failures',
      alarmDescription:
        'Triggers whenever the DischargeSathi Step Functions processing pipeline fails',
      metric: sfnFailedMetric,
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator:
        cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    sfnFailedAlarm.addAlarmAction(
      new cw_actions.SnsAction(this.opsAlertsTopic)
    );

    const api5xxAlarm = new cloudwatch.Alarm(this, 'Api5xxAlarm', {
      alarmName: 'DischargeSathi-Api-5xx',
      alarmDescription: 'Triggers when API Gateway returns 5XX errors',
      metric: api5xxMetric,
      threshold: 3,
      evaluationPeriods: 1,
      comparisonOperator:
        cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    api5xxAlarm.addAlarmAction(new cw_actions.SnsAction(this.opsAlertsTopic));

    if (props.eventsDlq) {
      const dlqAlarm = new cloudwatch.Alarm(this, 'EventsDlqDepthAlarm', {
        alarmName: 'DischargeSathi-Events-DLQ-NonEmpty',
        alarmDescription: 'Triggers when failed domain events enter the SQS DLQ',
        metric: props.eventsDlq.metricApproximateNumberOfMessagesVisible({
          statistic: 'Maximum',
        }),
        threshold: 1,
        evaluationPeriods: 1,
        comparisonOperator:
          cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      });
      dlqAlarm.addAlarmAction(new cw_actions.SnsAction(this.opsAlertsTopic));
    }

    this.dashboard = new cloudwatch.Dashboard(this, 'Dashboard', {
      dashboardName: 'DischargeSathi-Observability',
    });

    this.dashboard.addWidgets(
      new cloudwatch.TextWidget({
        markdown:
          '### DischargeSathi Observability (PHI-Free Telemetry)\nAll metrics track operational health only — zero patient health information or OCR text is logged.',
        width: 24,
        height: 2,
      }),
      new cloudwatch.GraphWidget({
        title: 'API Gateway Errors (4xx / 5xx)',
        left: [api4xxMetric, api5xxMetric],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'API Gateway Average Latency (ms)',
        left: [apiLatencyMetric],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'Step Functions Recovery Pipeline (Succeeded vs Failed)',
        left: [sfnSucceededMetric, sfnFailedMetric],
        width: 24,
      })
    );
  }
}

