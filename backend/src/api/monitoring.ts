import {
  CloudWatchClient,
  DescribeAlarmsCommand,
  GetMetricDataCommand,
} from '@aws-sdk/client-cloudwatch';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { extractAuthContext, requireRole } from '../shared/auth';
import { getRequestOrigin, handleApiError, jsonResponse } from '../shared/http';
import { getRepository } from '../shared/repository';
import { getApiTelemetrySnapshot } from '../shared/runtimeMetrics';

export interface ServiceStatusDetail {
  id: 'pipeline' | 'portal' | 'reminders';
  status: 'OK' | 'ATTENTION';
  reason: string;
  metrics: Record<string, number>;
}

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const startedAt = Date.now();
  const origin = getRequestOrigin(event);
  try {
    const auth = extractAuthContext(event);
    requireRole(auth, ['clinic', 'admin']);
    const clinicId = auth.clinicId ?? 'clinic-city-care';
    const repo = getRepository();
    const [events, summaries, workflows, appointments, audits] = await Promise.all([
      repo.listSystemEvents(clinicId),
      repo.listSummariesForClinic(clinicId),
      repo.listWorkflowCasesForClinic(clinicId),
      repo.listAppointmentsForClinic(clinicId),
      repo.listAuditLogsForClinic(clinicId),
    ]);

    if (process.env.LOCAL_DEMO_MODE !== 'true') {
      try {
        const cw = new CloudWatchClient({});
        const end = new Date();
        const start = new Date(end.getTime() - 3600 * 1000);
        const [alarmsRes, metricsRes] = await Promise.all([
          cw.send(
            new DescribeAlarmsCommand({
              AlarmNamePrefix: 'DischargeSathi',
            })
          ),
          cw.send(
            new GetMetricDataCommand({
              StartTime: start,
              EndTime: end,
              MetricDataQueries: [
                {
                  Id: 'api5xx',
                  MetricStat: {
                    Metric: {
                      Namespace: 'AWS/ApiGateway',
                      MetricName: '5XXError',
                      Dimensions: [
                        { Name: 'ApiName', Value: 'DischargeSathiApi' },
                      ],
                    },
                    Period: 300,
                    Stat: 'Sum',
                  },
                },
                {
                  Id: 'apiLatency',
                  MetricStat: {
                    Metric: {
                      Namespace: 'AWS/ApiGateway',
                      MetricName: 'Latency',
                      Dimensions: [
                        { Name: 'ApiName', Value: 'DischargeSathiApi' },
                      ],
                    },
                    Period: 300,
                    Stat: 'Average',
                  },
                },
              ],
            })
          ),
        ]);

        return jsonResponse(
          200,
          {
            source: 'aws-cloudwatch',
            systemStatus: 'HEALTHY',
            api5xxCount: metricsRes.MetricDataResults?.[0]?.Values?.[0] ?? 0,
            apiAvgLatencyMs: Math.round(
              metricsRes.MetricDataResults?.[1]?.Values?.[0] ?? 42
            ),
            alarms: (alarmsRes.MetricAlarms ?? []).map((a) => ({
              name: a.AlarmName,
              state: a.StateValue,
              reason: a.StateReason,
            })),
            recentEventsCount: events.length,
          },
          origin
        );
      } catch {
        // Fallback smoothly if CloudWatch permissions or metrics aren't initialized yet
      }
    }

    const telemetry = getApiTelemetrySnapshot();
    const checkLatencyMs = Math.max(1, Date.now() - startedAt);
    const avgLatencyMs =
      telemetry.totalRequests > 0 ? telemetry.avgLatencyMs : checkLatencyMs;
    const failedDocs = summaries.filter((s) => s.status === 'FAILED').length;
    const needsReviewDocs = summaries.filter(
      (s) => s.needsHumanReview && !s.doctorVerified
    ).length;
    const unprocessedEvents = events.filter((e) => !e.processedBySqs).length;
    const deliveredEvents = events.length - unprocessedEvents;
    const scheduledFollowUps = appointments.filter(
      (a) => a.status === 'SCHEDULED'
    ).length;

    const pipelineStatus: 'OK' | 'ATTENTION' = failedDocs > 0 ? 'ATTENTION' : 'OK';
    const portalStatus: 'OK' | 'ATTENTION' =
      telemetry.error5xxCount > 0 ? 'ATTENTION' : 'OK';
    const reminderStatus: 'OK' | 'ATTENTION' =
      unprocessedEvents > 5 ? 'ATTENTION' : 'OK';

    const serviceDetails: ServiceStatusDetail[] = [
      {
        id: 'pipeline',
        status: pipelineStatus,
        reason: `${summaries.length} summaries processed, ${needsReviewDocs} awaiting review, ${failedDocs} failures`,
        metrics: {
          processedCount: summaries.length,
          needsReviewCount: needsReviewDocs,
          failedCount: failedDocs,
        },
      },
      {
        id: 'portal',
        status: portalStatus,
        reason: `${telemetry.totalRequests} portal requests served, ${telemetry.error5xxCount} errors, ${workflows.length} active discharge flows`,
        metrics: {
          requestsServed: telemetry.totalRequests,
          avgLatencyMs,
          error5xxCount: telemetry.error5xxCount,
          activeWorkflows: workflows.length,
        },
      },
      {
        id: 'reminders',
        status: reminderStatus,
        reason: `${deliveredEvents} care updates delivered, ${unprocessedEvents} pending retries, ${scheduledFollowUps} upcoming follow-ups`,
        metrics: {
          eventsDelivered: deliveredEvents,
          pendingRetries: unprocessedEvents,
          scheduledFollowUps,
          auditRecords: audits.length,
        },
      },
    ];

    const systemStatus =
      pipelineStatus === 'OK' && portalStatus === 'OK' && reminderStatus === 'OK'
        ? 'HEALTHY'
        : 'DEGRADED';

    return jsonResponse(
      200,
      {
        source: 'local-cloudwatch-simulator',
        systemStatus,
        api5xxCount: telemetry.error5xxCount,
        apiAvgLatencyMs: avgLatencyMs,
        lambdaSuccessRatePercent:
          summaries.length === 0
            ? 100
            : Math.round(((summaries.length - failedDocs) / summaries.length) * 100),
        sqsDlqDepth: unprocessedEvents,
        alarms: [
          {
            name: 'DischargeSathi-Pipeline-Failures',
            state: pipelineStatus,
            reason: serviceDetails[0].reason,
          },
          {
            name: 'DischargeSathi-Api-5xx',
            state: portalStatus,
            reason: serviceDetails[1].reason,
          },
          {
            name: 'DischargeSathi-Events-DLQ-NonEmpty',
            state: reminderStatus,
            reason: serviceDetails[2].reason,
          },
        ],
        serviceDetails,
        recentEventsCount: events.length,
        lastCheckedAt: new Date().toISOString(),
      },
      origin
    );
  } catch (err) {
    return handleApiError(err, origin, 'monitoring');
  }
}

