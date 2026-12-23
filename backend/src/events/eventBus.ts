import crypto from 'node:crypto';
import {
  EventBridgeClient,
  PutEventsCommand,
} from '@aws-sdk/client-eventbridge';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import type { DomainEventType, SystemEventRecord } from '../shared/types';

export async function publishDomainEvent(
  args: {
    eventType: DomainEventType;
    patientId: string;
    summaryId?: string;
    detail: string;
    source?: string;
  },
  ebClient = new EventBridgeClient({})
): Promise<SystemEventRecord> {
  const record: SystemEventRecord = {
    eventId: `evt-${crypto.randomUUID().slice(0, 8)}`,
    eventType: args.eventType,
    patientId: args.patientId,
    summaryId: args.summaryId,
    source: args.source ?? 'dischargesathi.api',
    detail: args.detail,
    processedBySqs: process.env.LOCAL_DEMO_MODE === 'true',
    createdAt: new Date().toISOString(),
  };

  const repo = getRepository();
  await repo.addSystemEvent(record);

  const busName = process.env.EVENT_BUS_NAME;
  if (process.env.LOCAL_DEMO_MODE !== 'true' && busName) {
    await ebClient.send(
      new PutEventsCommand({
        Entries: [
          {
            EventBusName: busName,
            Source: record.source,
            DetailType: record.eventType,
            Detail: JSON.stringify({
              eventId: record.eventId,
              patientId: record.patientId,
              summaryId: record.summaryId,
              detail: record.detail,
              createdAt: record.createdAt,
            }),
          },
        ],
      })
    );
  }

  safeLog('INFO', 'domain_event_published', {
    eventId: record.eventId,
    eventType: record.eventType,
    summaryId: record.summaryId,
  });

  return record;
}

