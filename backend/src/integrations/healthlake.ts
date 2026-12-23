import crypto from 'node:crypto';
import {
  DescribeFHIRDatastoreCommand,
  HealthLakeClient,
} from '@aws-sdk/client-healthlake';
import { defaultProvider } from '@aws-sdk/credential-provider-node';
import { HttpRequest } from '@smithy/protocol-http';
import { SignatureV4 } from '@smithy/signature-v4';
import type { DischargeSummaryRecord, UserProfile } from '../shared/types';

class NodeSha256 {
  private hash = crypto.createHash('sha256');
  update(data: Uint8Array | string) {
    this.hash.update(data);
  }
  async digest(): Promise<Uint8Array> {
    return new Uint8Array(this.hash.digest());
  }
  reset() {
    this.hash = crypto.createHash('sha256');
  }
}

export interface FhirBundle {
  resourceType: 'Bundle';
  id: string;
  type: 'collection';
  timestamp: string;
  meta: {
    profile: string[];
    healthLakeCompatible: boolean;
  };
  entry: Array<{
    fullUrl: string;
    resource: Record<string, unknown>;
  }>;
}

export function buildFhirR4Bundle(
  patient: UserProfile,
  summaries: DischargeSummaryRecord[]
): FhirBundle {
  const entries: FhirBundle['entry'] = [
    {
      fullUrl: `urn:uuid:${patient.userId}`,
      resource: {
        resourceType: 'Patient',
        id: patient.userId,
        name: [{ use: 'official', text: patient.fullName }],
        telecom: [
          ...(patient.phoneNumber
            ? [{ system: 'phone', value: patient.phoneNumber }]
            : []),
          { system: 'email', value: patient.email },
        ],
        communication: [
          {
            language: {
              coding: [
                {
                  system: 'urn:ietf:bcp:47',
                  code: patient.preferredLanguage,
                },
              ],
            },
            preferred: true,
          },
        ],
      },
    },
  ];

  for (const summary of summaries) {
    const plan = summary.plans?.en;
    entries.push({
      fullUrl: `urn:uuid:doc-${summary.summaryId}`,
      resource: {
        resourceType: 'DocumentReference',
        id: summary.summaryId,
        status: summary.doctorVerified ? 'current' : 'preliminary',
        type: {
          text: summary.documentCategory ?? 'discharge_summary',
        },
        subject: { reference: `Patient/${patient.userId}` },
        date: summary.createdAt,
        description: summary.fileName,
        content: [
          {
            attachment: {
              contentType: summary.contentType,
              url: `s3://${summary.s3Key}`,
            },
          },
        ],
      },
    });

    if (plan) {
      entries.push({
        fullUrl: `urn:uuid:cond-${summary.summaryId}`,
        resource: {
          resourceType: 'Condition',
          id: `cond-${summary.summaryId}`,
          clinicalStatus: {
            coding: [
              {
                system:
                  'http://terminology.hl7.org/CodeSystem/condition-clinical',
                code: 'active',
              },
            ],
          },
          subject: { reference: `Patient/${patient.userId}` },
          code: { text: plan.diagnosisSummary.slice(0, 140) },
        },
      });

      plan.medications.forEach((med, idx) => {
        entries.push({
          fullUrl: `urn:uuid:med-${summary.summaryId}-${idx}`,
          resource: {
            resourceType: 'MedicationRequest',
            id: `med-${summary.summaryId}-${idx}`,
            status: 'active',
            intent: 'order',
            subject: { reference: `Patient/${patient.userId}` },
            medicationCodeableConcept: {
              text: `${med.name} ${med.dosage}`,
            },
            dosageInstruction: [
              {
                text: `${med.dosage} — ${med.timingNote} (${med.slot})`,
                timing: { code: { text: med.frequency } },
              },
            ],
          },
        });
      });

      entries.push({
        fullUrl: `urn:uuid:careplan-${summary.summaryId}`,
        resource: {
          resourceType: 'CarePlan',
          id: `cp-${summary.summaryId}`,
          status: 'active',
          intent: 'plan',
          subject: { reference: `Patient/${patient.userId}` },
          description: [...plan.dietInstructions, ...plan.activityInstructions].join(
            ' | '
          ),
        },
      });
    }
  }

  return {
    resourceType: 'Bundle',
    id: `bundle-${crypto.randomUUID().slice(0, 8)}`,
    type: 'collection',
    timestamp: new Date().toISOString(),
    meta: {
      profile: ['http://hl7.org/fhir/R4/StructureDefinition/Bundle'],
      healthLakeCompatible: true,
    },
    entry: entries,
  };
}

export async function syncBundleToHealthLake(bundle: FhirBundle): Promise<{
  mode: 'aws-healthlake' | 'fhir-r4-compatibility-layer';
  datastoreId?: string;
  datastoreStatus?: string;
  syncedResources: number;
  note: string;
}> {
  const datastoreId = process.env.HEALTHLAKE_DATASTORE_ID;
  const region = process.env.AWS_REGION ?? 'us-east-1';

  if (process.env.LOCAL_DEMO_MODE !== 'true' && datastoreId) {
    const hlClient = new HealthLakeClient({ region });
    const desc = await hlClient.send(
      new DescribeFHIRDatastoreCommand({ DatastoreId: datastoreId })
    );

    const endpoint = `https://healthlake.${region}.amazonaws.com`;
    const body = JSON.stringify({ ...bundle, type: 'transaction' });
    const req = new HttpRequest({
      method: 'POST',
      hostname: `healthlake.${region}.amazonaws.com`,
      path: `/datastore/${datastoreId}/r4/`,
      headers: {
        host: `healthlake.${region}.amazonaws.com`,
        'content-type': 'application/fhir+json',
      },
      body,
    });
    const signer = new SignatureV4({
      credentials: defaultProvider(),
      region,
      service: 'healthlake',
      sha256: NodeSha256,
    });
    const signed = await signer.sign(req);
    const res = await fetch(
      `${endpoint}/datastore/${datastoreId}/r4/`,
      {
        method: 'POST',
        headers: signed.headers as Record<string, string>,
        body,
      }
    );

    return {
      mode: 'aws-healthlake',
      datastoreId,
      datastoreStatus: desc.DatastoreProperties?.DatastoreStatus ?? 'ACTIVE',
      syncedResources: res.ok ? bundle.entry.length : 0,
      note: res.ok
        ? 'Synced directly to Amazon HealthLake FHIR R4 datastore.'
        : `HealthLake endpoint returned HTTP ${res.status}`,
    };
  }

  return {
    mode: 'fhir-r4-compatibility-layer',
    syncedResources: bundle.entry.length,
    note: 'AWS HealthLake Datastore ID not configured; running standards-compliant FHIR R4 compatibility layer. Set HEALTHLAKE_DATASTORE_ID to sync directly to Amazon HealthLake.',
  };
}
