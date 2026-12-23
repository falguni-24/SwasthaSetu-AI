import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand,
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import type {
  AppointmentRecord,
  AuditLogRecord,
  ChatMessageRecord,
  ConsultationRequestRecord,
  DischargeSummaryRecord,
  DischargeWorkflowCase,
  DoseLogRecord,
  NotificationLogRecord,
  PatientConsentRecord,
  PatientFeedbackRecord,
  RecoveryUpdateRecord,
  SystemEventRecord,
  UserProfile,
} from './types';

export interface IDataRepository {
  getUserProfile(userId: string): Promise<UserProfile | null>;
  upsertUserProfile(profile: UserProfile): Promise<UserProfile>;
  listClinicUsers(clinicId: string): Promise<UserProfile[]>;
  createSummary(record: DischargeSummaryRecord): Promise<DischargeSummaryRecord>;
  getSummary(patientId: string, summaryId: string): Promise<DischargeSummaryRecord | null>;
  getSummaryById(summaryId: string): Promise<DischargeSummaryRecord | null>;
  listSummariesForPatient(patientId: string): Promise<DischargeSummaryRecord[]>;
  listSummariesForClinic(clinicId: string): Promise<DischargeSummaryRecord[]>;
  updateSummary(
    patientId: string,
    summaryId: string,
    patch: Partial<DischargeSummaryRecord>
  ): Promise<DischargeSummaryRecord>;
  saveDoseLogs(doses: DoseLogRecord[]): Promise<void>;
  getDoseById(doseId: string): Promise<DoseLogRecord | null>;
  listDoseLogsForPatient(patientId: string): Promise<DoseLogRecord[]>;
  updateDoseStatus(
    patientId: string,
    doseId: string,
    status: DoseLogRecord['status'],
    caregiverAlerted?: boolean
  ): Promise<DoseLogRecord>;
  addNotification(record: NotificationLogRecord): Promise<NotificationLogRecord>;
  listNotificationsForPatient(patientId: string): Promise<NotificationLogRecord[]>;
  markNotificationRead(patientId: string, notificationId: string): Promise<void>;
  markAllNotificationsRead(patientId: string): Promise<void>;
  addChatMessage(record: ChatMessageRecord): Promise<ChatMessageRecord>;
  listChatMessages(summaryId: string): Promise<ChatMessageRecord[]>;
  deleteSummaryCascade(patientId: string, summaryId: string): Promise<void>;
  deleteAllPatientData(patientId: string): Promise<{ deletedSummaries: number }>;
  getConsent(patientId: string): Promise<PatientConsentRecord>;
  upsertConsent(consent: PatientConsentRecord): Promise<PatientConsentRecord>;
  addAuditLog(log: AuditLogRecord): Promise<AuditLogRecord>;
  listAuditLogsForPatient(patientId: string): Promise<AuditLogRecord[]>;
  listAuditLogsForClinic(clinicId: string): Promise<AuditLogRecord[]>;
  saveWorkflowCase(wf: DischargeWorkflowCase): Promise<DischargeWorkflowCase>;
  getWorkflowCase(workflowId: string): Promise<DischargeWorkflowCase | null>;
  listWorkflowCasesForClinic(clinicId: string): Promise<DischargeWorkflowCase[]>;
  listWorkflowCasesForPatient(patientId: string): Promise<DischargeWorkflowCase[]>;
  saveAppointment(appt: AppointmentRecord): Promise<AppointmentRecord>;
  getAppointment(appointmentId: string): Promise<AppointmentRecord | null>;
  listAppointmentsForPatient(patientId: string): Promise<AppointmentRecord[]>;
  listAppointmentsForClinic(clinicId: string): Promise<AppointmentRecord[]>;
  saveConsultation(req: ConsultationRequestRecord): Promise<ConsultationRequestRecord>;
  getConsultation(consultationId: string): Promise<ConsultationRequestRecord | null>;
  listConsultationsForPatient(patientId: string): Promise<ConsultationRequestRecord[]>;
  listConsultationsForClinic(clinicId: string): Promise<ConsultationRequestRecord[]>;
  addRecoveryUpdate(update: RecoveryUpdateRecord): Promise<RecoveryUpdateRecord>;
  listRecoveryUpdatesForPatient(patientId: string): Promise<RecoveryUpdateRecord[]>;
  listRecoveryUpdatesForClinic(clinicId: string): Promise<RecoveryUpdateRecord[]>;
  addFeedback(fb: PatientFeedbackRecord): Promise<PatientFeedbackRecord>;
  listFeedbackForClinic(clinicId: string): Promise<PatientFeedbackRecord[]>;
  addSystemEvent(ev: SystemEventRecord): Promise<SystemEventRecord>;
  markSystemEventProcessed(patientId: string, eventId: string): Promise<void>;
  listSystemEvents(clinicId?: string): Promise<SystemEventRecord[]>;
}

export class DynamoDataRepository implements IDataRepository {
  private readonly docClient: DynamoDBDocumentClient;
  private readonly tableName: string;

  constructor(tableName = process.env.TABLE_NAME ?? 'DischargeSathiTable') {
    const client = new DynamoDBClient({});
    this.docClient = DynamoDBDocumentClient.from(client);
    this.tableName = tableName;
  }

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    const res = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `USER#${userId}`, SK: 'PROFILE' },
      })
    );
    return (res.Item as UserProfile | undefined) ?? null;
  }

  async upsertUserProfile(profile: UserProfile): Promise<UserProfile> {
    const item = {
      PK: `USER#${profile.userId}`,
      SK: 'PROFILE',
      GSI1PK: `CLINIC#${profile.clinicId ?? 'clinic-city-care'}`,
      GSI1SK: `USER#${profile.role}#${profile.userId}`,
      ...profile,
    };
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: item,
      })
    );
    return profile;
  }

  async listClinicUsers(clinicId: string): Promise<UserProfile[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `CLINIC#${clinicId}`,
          ':skPrefix': 'USER#',
        },
      })
    );
    return (res.Items as UserProfile[] | undefined) ?? [];
  }

  async createSummary(record: DischargeSummaryRecord): Promise<DischargeSummaryRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${record.patientId}`,
          SK: `SUMMARY#${record.summaryId}`,
          GSI1PK: `CLINIC#${record.clinicId}`,
          GSI1SK: `SUMMARY#${record.createdAt}#${record.summaryId}`,
          GSI2PK: `SUMMARY#${record.summaryId}`,
          GSI2SK: 'METADATA',
          ...record,
        },
      })
    );
    return record;
  }

  async getSummary(
    patientId: string,
    summaryId: string
  ): Promise<DischargeSummaryRecord | null> {
    const res = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `PATIENT#${patientId}`, SK: `SUMMARY#${summaryId}` },
      })
    );
    return (res.Item as DischargeSummaryRecord | undefined) ?? null;
  }

  async getSummaryById(summaryId: string): Promise<DischargeSummaryRecord | null> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI2',
        KeyConditionExpression: 'GSI2PK = :pk AND GSI2SK = :sk',
        ExpressionAttributeValues: {
          ':pk': `SUMMARY#${summaryId}`,
          ':sk': 'METADATA',
        },
        Limit: 1,
      })
    );
    return ((res.Items as DischargeSummaryRecord[] | undefined) ?? [])[0] ?? null;
  }

  async listSummariesForPatient(
    patientId: string
  ): Promise<DischargeSummaryRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `PATIENT#${patientId}`,
          ':skPrefix': 'SUMMARY#',
        },
      })
    );
    return (res.Items as DischargeSummaryRecord[] | undefined) ?? [];
  }

  async listSummariesForClinic(
    clinicId: string
  ): Promise<DischargeSummaryRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `CLINIC#${clinicId}`,
          ':skPrefix': 'SUMMARY#',
        },
      })
    );
    return (res.Items as DischargeSummaryRecord[] | undefined) ?? [];
  }

  async updateSummary(
    patientId: string,
    summaryId: string,
    patch: Partial<DischargeSummaryRecord>
  ): Promise<DischargeSummaryRecord> {
    const existing = await this.getSummary(patientId, summaryId);
    if (!existing) {
      throw new Error(`Summary ${summaryId} not found`);
    }
    const merged: DischargeSummaryRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await this.createSummary(merged);
    return merged;
  }

  async saveDoseLogs(doses: DoseLogRecord[]): Promise<void> {
    await Promise.all(
      doses.map((d) =>
        this.docClient.send(
          new PutCommand({
            TableName: this.tableName,
            Item: {
              PK: `PATIENT#${d.patientId}`,
              SK: `DOSE#${d.doseId}`,
              GSI2PK: `DOSE#${d.doseId}`,
              GSI2SK: 'METADATA',
              ...d,
            },
          })
        )
      )
    );
  }

  async getDoseById(doseId: string): Promise<DoseLogRecord | null> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI2',
        KeyConditionExpression: 'GSI2PK = :pk AND GSI2SK = :sk',
        ExpressionAttributeValues: {
          ':pk': `DOSE#${doseId}`,
          ':sk': 'METADATA',
        },
        Limit: 1,
      })
    );
    return ((res.Items as DoseLogRecord[] | undefined) ?? [])[0] ?? null;
  }

  async listDoseLogsForPatient(patientId: string): Promise<DoseLogRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `PATIENT#${patientId}`,
          ':skPrefix': 'DOSE#',
        },
      })
    );
    return (res.Items as DoseLogRecord[] | undefined) ?? [];
  }

  async updateDoseStatus(
    patientId: string,
    doseId: string,
    status: DoseLogRecord['status'],
    caregiverAlerted = false
  ): Promise<DoseLogRecord> {
    const existing = await this.getDoseById(doseId);
    if (!existing || existing.patientId !== patientId) {
      throw new Error(`Dose ${doseId} not found`);
    }
    const updated: DoseLogRecord = {
      ...existing,
      status,
      takenAt: status === 'TAKEN' ? new Date().toISOString() : existing.takenAt,
      caregiverAlerted: existing.caregiverAlerted || caregiverAlerted,
    };
    await this.saveDoseLogs([updated]);
    return updated;
  }

  async addNotification(
    record: NotificationLogRecord
  ): Promise<NotificationLogRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${record.patientId}`,
          SK: `NOTIF#${record.createdAt}#${record.notificationId}`,
          ...record,
        },
      })
    );
    return record;
  }

  async listNotificationsForPatient(
    patientId: string
  ): Promise<NotificationLogRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `PATIENT#${patientId}`,
          ':skPrefix': 'NOTIF#',
        },
        ScanIndexForward: false,
      })
    );
    return (res.Items as NotificationLogRecord[] | undefined) ?? [];
  }

  async addChatMessage(record: ChatMessageRecord): Promise<ChatMessageRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `SUMMARY#${record.summaryId}`,
          SK: `CHAT#${record.createdAt}#${record.messageId}`,
          ...record,
        },
      })
    );
    return record;
  }

  async listChatMessages(summaryId: string): Promise<ChatMessageRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `SUMMARY#${summaryId}`,
          ':skPrefix': 'CHAT#',
        },
        ScanIndexForward: true,
      })
    );
    return (res.Items as ChatMessageRecord[] | undefined) ?? [];
  }

  async deleteSummaryCascade(patientId: string, summaryId: string): Promise<void> {
    await this.docClient.send(
      new DeleteCommand({
        TableName: this.tableName,
        Key: { PK: `PATIENT#${patientId}`, SK: `SUMMARY#${summaryId}` },
      })
    );

    const doses = await this.listDoseLogsForPatient(patientId);
    const matchingDoses = doses.filter((d) => d.summaryId === summaryId);
    const chats = await this.listChatMessages(summaryId);

    const deletes = [
      ...matchingDoses.map((d) => ({
        DeleteRequest: { Key: { PK: `PATIENT#${patientId}`, SK: `DOSE#${d.doseId}` } },
      })),
      ...chats.map((c) => ({
        DeleteRequest: {
          Key: {
            PK: `SUMMARY#${summaryId}`,
            SK: `CHAT#${c.createdAt}#${c.messageId}`,
          },
        },
      })),
    ];

    for (let i = 0; i < deletes.length; i += 25) {
      await this.docClient.send(
        new BatchWriteCommand({
          RequestItems: { [this.tableName]: deletes.slice(i, i + 25) },
        })
      );
    }
  }

  async deleteAllPatientData(
    patientId: string
  ): Promise<{ deletedSummaries: number }> {
    const summaries = await this.listSummariesForPatient(patientId);
    for (const s of summaries) {
      await this.deleteSummaryCascade(patientId, s.summaryId);
    }
    const notifs = await this.listNotificationsForPatient(patientId);
    for (let i = 0; i < notifs.length; i += 25) {
      await this.docClient.send(
        new BatchWriteCommand({
          RequestItems: {
            [this.tableName]: notifs.slice(i, i + 25).map((n) => ({
              DeleteRequest: {
                Key: {
                  PK: `PATIENT#${patientId}`,
                  SK: `NOTIF#${n.createdAt}#${n.notificationId}`,
                },
              },
            })),
          },
        })
      );
    }
    return { deletedSummaries: summaries.length };
  }

  async markNotificationRead(patientId: string, notificationId: string): Promise<void> {
    const list = await this.listNotificationsForPatient(patientId);
    const target = list.find((n) => n.notificationId === notificationId);
    if (!target) return;
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${patientId}`,
          SK: `NOTIF#${target.createdAt}#${target.notificationId}`,
          ...target,
          read: true,
        },
      })
    );
  }

  async markAllNotificationsRead(patientId: string): Promise<void> {
    const list = await this.listNotificationsForPatient(patientId);
    await Promise.all(
      list
        .filter((n) => !n.read)
        .map((n) =>
          this.docClient.send(
            new PutCommand({
              TableName: this.tableName,
              Item: {
                PK: `PATIENT#${patientId}`,
                SK: `NOTIF#${n.createdAt}#${n.notificationId}`,
                ...n,
                read: true,
              },
            })
          )
        )
    );
  }

  async getConsent(patientId: string): Promise<PatientConsentRecord> {
    const res = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `PATIENT#${patientId}`, SK: 'CONSENT' },
      })
    );
    return (
      (res.Item as PatientConsentRecord | undefined) ?? {
        patientId,
        sharePlanWithCaregiver: true,
        shareMissedDoseAlerts: true,
        shareAppointmentsWithCaregiver: true,
        allowAnonymizedAnalytics: true,
        updatedAt: new Date().toISOString(),
      }
    );
  }

  async upsertConsent(consent: PatientConsentRecord): Promise<PatientConsentRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${consent.patientId}`,
          SK: 'CONSENT',
          ...consent,
        },
      })
    );
    return consent;
  }

  async addAuditLog(log: AuditLogRecord): Promise<AuditLogRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${log.patientId}`,
          SK: `AUDIT#${log.createdAt}#${log.auditId}`,
          GSI1PK: 'CLINIC#clinic-city-care',
          GSI1SK: `AUDIT#${log.createdAt}#${log.auditId}`,
          ...log,
        },
      })
    );
    return log;
  }

  async listAuditLogsForPatient(patientId: string): Promise<AuditLogRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `PATIENT#${patientId}`,
          ':skPrefix': 'AUDIT#',
        },
        ScanIndexForward: false,
      })
    );
    return (res.Items as AuditLogRecord[] | undefined) ?? [];
  }

  async listAuditLogsForClinic(clinicId: string): Promise<AuditLogRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `CLINIC#${clinicId}`,
          ':skPrefix': 'AUDIT#',
        },
        ScanIndexForward: false,
      })
    );
    return (res.Items as AuditLogRecord[] | undefined) ?? [];
  }

  async saveWorkflowCase(wf: DischargeWorkflowCase): Promise<DischargeWorkflowCase> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${wf.patientId}`,
          SK: `WORKFLOW#${wf.workflowId}`,
          GSI1PK: `CLINIC#${wf.clinicId}`,
          GSI1SK: `WORKFLOW#${wf.createdAt}#${wf.workflowId}`,
          GSI2PK: `WORKFLOW#${wf.workflowId}`,
          GSI2SK: 'METADATA',
          ...wf,
        },
      })
    );
    return wf;
  }

  async getWorkflowCase(workflowId: string): Promise<DischargeWorkflowCase | null> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI2',
        KeyConditionExpression: 'GSI2PK = :pk AND GSI2SK = :sk',
        ExpressionAttributeValues: {
          ':pk': `WORKFLOW#${workflowId}`,
          ':sk': 'METADATA',
        },
        Limit: 1,
      })
    );
    return ((res.Items as DischargeWorkflowCase[] | undefined) ?? [])[0] ?? null;
  }

  async listWorkflowCasesForClinic(
    clinicId: string
  ): Promise<DischargeWorkflowCase[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `CLINIC#${clinicId}`,
          ':skPrefix': 'WORKFLOW#',
        },
        ScanIndexForward: false,
      })
    );
    return (res.Items as DischargeWorkflowCase[] | undefined) ?? [];
  }

  async listWorkflowCasesForPatient(
    patientId: string
  ): Promise<DischargeWorkflowCase[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `PATIENT#${patientId}`,
          ':skPrefix': 'WORKFLOW#',
        },
      })
    );
    return (res.Items as DischargeWorkflowCase[] | undefined) ?? [];
  }

  async saveAppointment(appt: AppointmentRecord): Promise<AppointmentRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${appt.patientId}`,
          SK: `APPT#${appt.appointmentId}`,
          GSI1PK: 'CLINIC#clinic-city-care',
          GSI1SK: `APPT#${appt.scheduledAt}#${appt.appointmentId}`,
          GSI2PK: `APPT#${appt.appointmentId}`,
          GSI2SK: 'METADATA',
          ...appt,
        },
      })
    );
    return appt;
  }

  async getAppointment(appointmentId: string): Promise<AppointmentRecord | null> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI2',
        KeyConditionExpression: 'GSI2PK = :pk AND GSI2SK = :sk',
        ExpressionAttributeValues: {
          ':pk': `APPT#${appointmentId}`,
          ':sk': 'METADATA',
        },
        Limit: 1,
      })
    );
    return ((res.Items as AppointmentRecord[] | undefined) ?? [])[0] ?? null;
  }

  async listAppointmentsForPatient(
    patientId: string
  ): Promise<AppointmentRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `PATIENT#${patientId}`,
          ':skPrefix': 'APPT#',
        },
      })
    );
    return (res.Items as AppointmentRecord[] | undefined) ?? [];
  }

  async listAppointmentsForClinic(
    clinicId: string
  ): Promise<AppointmentRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `CLINIC#${clinicId}`,
          ':skPrefix': 'APPT#',
        },
      })
    );
    return (res.Items as AppointmentRecord[] | undefined) ?? [];
  }

  async saveConsultation(
    req: ConsultationRequestRecord
  ): Promise<ConsultationRequestRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${req.patientId}`,
          SK: `CONSULT#${req.consultationId}`,
          GSI1PK: 'CLINIC#clinic-city-care',
          GSI1SK: `CONSULT#${req.createdAt}#${req.consultationId}`,
          GSI2PK: `CONSULT#${req.consultationId}`,
          GSI2SK: 'METADATA',
          ...req,
        },
      })
    );
    return req;
  }

  async getConsultation(
    consultationId: string
  ): Promise<ConsultationRequestRecord | null> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI2',
        KeyConditionExpression: 'GSI2PK = :pk AND GSI2SK = :sk',
        ExpressionAttributeValues: {
          ':pk': `CONSULT#${consultationId}`,
          ':sk': 'METADATA',
        },
        Limit: 1,
      })
    );
    return (
      ((res.Items as ConsultationRequestRecord[] | undefined) ?? [])[0] ?? null
    );
  }

  async listConsultationsForPatient(
    patientId: string
  ): Promise<ConsultationRequestRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `PATIENT#${patientId}`,
          ':skPrefix': 'CONSULT#',
        },
      })
    );
    return (res.Items as ConsultationRequestRecord[] | undefined) ?? [];
  }

  async listConsultationsForClinic(
    clinicId: string
  ): Promise<ConsultationRequestRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `CLINIC#${clinicId}`,
          ':skPrefix': 'CONSULT#',
        },
        ScanIndexForward: false,
      })
    );
    return (res.Items as ConsultationRequestRecord[] | undefined) ?? [];
  }

  async addRecoveryUpdate(
    update: RecoveryUpdateRecord
  ): Promise<RecoveryUpdateRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${update.patientId}`,
          SK: `RECOVERY#${update.createdAt}#${update.updateId}`,
          GSI1PK: 'CLINIC#clinic-city-care',
          GSI1SK: `RECOVERY#${update.createdAt}#${update.updateId}`,
          ...update,
        },
      })
    );
    return update;
  }

  async listRecoveryUpdatesForPatient(
    patientId: string
  ): Promise<RecoveryUpdateRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `PATIENT#${patientId}`,
          ':skPrefix': 'RECOVERY#',
        },
        ScanIndexForward: false,
      })
    );
    return (res.Items as RecoveryUpdateRecord[] | undefined) ?? [];
  }

  async listRecoveryUpdatesForClinic(
    clinicId: string
  ): Promise<RecoveryUpdateRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `CLINIC#${clinicId}`,
          ':skPrefix': 'RECOVERY#',
        },
        ScanIndexForward: false,
      })
    );
    return (res.Items as RecoveryUpdateRecord[] | undefined) ?? [];
  }

  async addFeedback(fb: PatientFeedbackRecord): Promise<PatientFeedbackRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${fb.patientId}`,
          SK: `FEEDBACK#${fb.createdAt}#${fb.feedbackId}`,
          GSI1PK: 'CLINIC#clinic-city-care',
          GSI1SK: `FEEDBACK#${fb.createdAt}#${fb.feedbackId}`,
          ...fb,
        },
      })
    );
    return fb;
  }

  async listFeedbackForClinic(
    clinicId: string
  ): Promise<PatientFeedbackRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `CLINIC#${clinicId}`,
          ':skPrefix': 'FEEDBACK#',
        },
        ScanIndexForward: false,
      })
    );
    return (res.Items as PatientFeedbackRecord[] | undefined) ?? [];
  }

  async addSystemEvent(ev: SystemEventRecord): Promise<SystemEventRecord> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${ev.patientId}`,
          SK: `EVENT#${ev.createdAt}#${ev.eventId}`,
          GSI1PK: 'CLINIC#clinic-city-care',
          GSI1SK: `EVENT#${ev.createdAt}#${ev.eventId}`,
          ...ev,
        },
      })
    );
    return ev;
  }

  async markSystemEventProcessed(
    patientId: string,
    eventId: string
  ): Promise<void> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `PATIENT#${patientId}`,
          ':skPrefix': 'EVENT#',
        },
      })
    );
    const match = (res.Items as SystemEventRecord[] | undefined)?.find(
      (e) => e.eventId === eventId
    );
    if (!match) return;
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PATIENT#${patientId}`,
          SK: `EVENT#${match.createdAt}#${match.eventId}`,
          GSI1PK: 'CLINIC#clinic-city-care',
          GSI1SK: `EVENT#${match.createdAt}#${match.eventId}`,
          ...match,
          processedBySqs: true,
        },
      })
    );
  }

  async listSystemEvents(clinicId = 'clinic-city-care'): Promise<SystemEventRecord[]> {
    const res = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `CLINIC#${clinicId}`,
          ':skPrefix': 'EVENT#',
        },
        ScanIndexForward: false,
        Limit: 50,
      })
    );
    return (res.Items as SystemEventRecord[] | undefined) ?? [];
  }
}

export class MemoryDataRepository implements IDataRepository {
  private readonly users = new Map<string, UserProfile>();
  private readonly summaries = new Map<string, DischargeSummaryRecord>();
  private readonly doses = new Map<string, DoseLogRecord>();
  private readonly notifications = new Map<string, NotificationLogRecord[]>();
  private readonly chats = new Map<string, ChatMessageRecord[]>();
  private readonly consents = new Map<string, PatientConsentRecord>();
  private readonly audits: AuditLogRecord[] = [];
  private readonly workflows = new Map<string, DischargeWorkflowCase>();
  private readonly appointments = new Map<string, AppointmentRecord>();
  private readonly consultations = new Map<string, ConsultationRequestRecord>();
  private readonly recoveryUpdates: RecoveryUpdateRecord[] = [];
  private readonly feedback: PatientFeedbackRecord[] = [];
  private readonly events: SystemEventRecord[] = [];

  constructor(seedDemo = true) {
    if (seedDemo) {
      this.seedDemoProfiles();
    }
  }

  private seedDemoProfiles(): void {
    const now = new Date().toISOString();
    const demoProfiles: UserProfile[] = [
      {
        userId: 'patient-ramesh',
        email: 'ramesh.kulkarni@demo.local',
        fullName: 'Ramesh Kulkarni',
        role: 'patient',
        preferredLanguage: 'mr',
        phoneNumber: '+919800000001',
        caregiverEmail: 'priya.kulkarni@demo.local',
        caregiverPhone: '+919800000002',
        clinicId: 'clinic-city-care',
        updatedAt: now,
      },
      {
        userId: 'caregiver-priya',
        email: 'priya.kulkarni@demo.local',
        fullName: 'Priya Kulkarni',
        role: 'caregiver',
        preferredLanguage: 'mr',
        phoneNumber: '+919800000002',
        linkedPatientIds: ['patient-ramesh'],
        clinicId: 'clinic-city-care',
        updatedAt: now,
      },
      {
        userId: 'clinic-dr-anjali',
        email: 'dr.anjali@citycare.demo.local',
        fullName: 'Dr. Anjali Deshmukh',
        role: 'clinic',
        preferredLanguage: 'en',
        department: 'Cardiology',
        clinicId: 'clinic-city-care',
        updatedAt: now,
      },
      {
        userId: 'admin-vikram',
        email: 'admin.vikram@citycare.demo.local',
        fullName: 'Vikram Joshi',
        role: 'admin',
        preferredLanguage: 'en',
        department: 'Hospital Administration',
        clinicId: 'clinic-city-care',
        updatedAt: now,
      },
    ];
    for (const p of demoProfiles) {
      this.users.set(p.userId, p);
    }
    this.users.set('patient-ramesh', {
      ...demoProfiles[0],
      emergencyContactName: 'Priya Kulkarni (Daughter)',
      emergencyContactPhone: '+919800000002',
      notificationPreferences: {
        dischargeAlerts: true,
        medicineReminders: true,
        followUpReminders: true,
        missedAppointmentAlerts: true,
        caregiverAlerts: true,
        smsEnabled: true,
        emailEnabled: true,
      },
    });
  }

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    return this.users.get(userId) ?? null;
  }

  async upsertUserProfile(profile: UserProfile): Promise<UserProfile> {
    this.users.set(profile.userId, profile);
    return profile;
  }

  async listClinicUsers(clinicId: string): Promise<UserProfile[]> {
    return Array.from(this.users.values()).filter(
      (u) => (u.clinicId ?? 'clinic-city-care') === clinicId
    );
  }

  async createSummary(record: DischargeSummaryRecord): Promise<DischargeSummaryRecord> {
    this.summaries.set(record.summaryId, record);
    return record;
  }

  async getSummary(
    patientId: string,
    summaryId: string
  ): Promise<DischargeSummaryRecord | null> {
    const item = this.summaries.get(summaryId);
    return item && item.patientId === patientId ? item : null;
  }

  async getSummaryById(summaryId: string): Promise<DischargeSummaryRecord | null> {
    return this.summaries.get(summaryId) ?? null;
  }

  async listSummariesForPatient(
    patientId: string
  ): Promise<DischargeSummaryRecord[]> {
    return Array.from(this.summaries.values())
      .filter((s) => s.patientId === patientId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listSummariesForClinic(
    clinicId: string
  ): Promise<DischargeSummaryRecord[]> {
    return Array.from(this.summaries.values())
      .filter((s) => s.clinicId === clinicId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async updateSummary(
    patientId: string,
    summaryId: string,
    patch: Partial<DischargeSummaryRecord>
  ): Promise<DischargeSummaryRecord> {
    const existing = await this.getSummary(patientId, summaryId);
    if (!existing) {
      throw new Error(`Summary ${summaryId} not found`);
    }
    const merged: DischargeSummaryRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.summaries.set(summaryId, merged);
    return merged;
  }

  async saveDoseLogs(doses: DoseLogRecord[]): Promise<void> {
    for (const d of doses) {
      this.doses.set(d.doseId, d);
    }
  }

  async getDoseById(doseId: string): Promise<DoseLogRecord | null> {
    return this.doses.get(doseId) ?? null;
  }

  async listDoseLogsForPatient(patientId: string): Promise<DoseLogRecord[]> {
    return Array.from(this.doses.values()).filter(
      (d) => d.patientId === patientId
    );
  }

  async updateDoseStatus(
    patientId: string,
    doseId: string,
    status: DoseLogRecord['status'],
    caregiverAlerted = false
  ): Promise<DoseLogRecord> {
    const existing = this.doses.get(doseId);
    if (!existing || existing.patientId !== patientId) {
      throw new Error(`Dose ${doseId} not found`);
    }
    const updated: DoseLogRecord = {
      ...existing,
      status,
      takenAt: status === 'TAKEN' ? new Date().toISOString() : existing.takenAt,
      caregiverAlerted: existing.caregiverAlerted || caregiverAlerted,
    };
    this.doses.set(doseId, updated);
    return updated;
  }

  async addNotification(
    record: NotificationLogRecord
  ): Promise<NotificationLogRecord> {
    const list = this.notifications.get(record.patientId) ?? [];
    list.unshift(record);
    this.notifications.set(record.patientId, list);
    return record;
  }

  async listNotificationsForPatient(
    patientId: string
  ): Promise<NotificationLogRecord[]> {
    return this.notifications.get(patientId) ?? [];
  }

  async addChatMessage(record: ChatMessageRecord): Promise<ChatMessageRecord> {
    const list = this.chats.get(record.summaryId) ?? [];
    list.push(record);
    this.chats.set(record.summaryId, list);
    return record;
  }

  async listChatMessages(summaryId: string): Promise<ChatMessageRecord[]> {
    return this.chats.get(summaryId) ?? [];
  }

  async deleteSummaryCascade(patientId: string, summaryId: string): Promise<void> {
    const existing = this.summaries.get(summaryId);
    if (existing && existing.patientId === patientId) {
      this.summaries.delete(summaryId);
    }
    for (const [doseId, dose] of this.doses.entries()) {
      if (dose.patientId === patientId && dose.summaryId === summaryId) {
        this.doses.delete(doseId);
      }
    }
    this.chats.delete(summaryId);
  }

  async deleteAllPatientData(
    patientId: string
  ): Promise<{ deletedSummaries: number }> {
    const summaries = await this.listSummariesForPatient(patientId);
    for (const s of summaries) {
      await this.deleteSummaryCascade(patientId, s.summaryId);
    }
    this.notifications.delete(patientId);
    return { deletedSummaries: summaries.length };
  }

  async markNotificationRead(patientId: string, notificationId: string): Promise<void> {
    const list = this.notifications.get(patientId) ?? [];
    for (const item of list) {
      if (item.notificationId === notificationId) item.read = true;
    }
  }

  async markAllNotificationsRead(patientId: string): Promise<void> {
    const list = this.notifications.get(patientId) ?? [];
    for (const item of list) {
      item.read = true;
    }
  }

  async getConsent(patientId: string): Promise<PatientConsentRecord> {
    return (
      this.consents.get(patientId) ?? {
        patientId,
        sharePlanWithCaregiver: true,
        shareMissedDoseAlerts: true,
        shareAppointmentsWithCaregiver: true,
        allowAnonymizedAnalytics: true,
        updatedAt: new Date().toISOString(),
      }
    );
  }

  async upsertConsent(consent: PatientConsentRecord): Promise<PatientConsentRecord> {
    this.consents.set(consent.patientId, consent);
    return consent;
  }

  async addAuditLog(log: AuditLogRecord): Promise<AuditLogRecord> {
    this.audits.unshift(log);
    return log;
  }

  async listAuditLogsForPatient(patientId: string): Promise<AuditLogRecord[]> {
    return this.audits.filter((a) => a.patientId === patientId);
  }

  async listAuditLogsForClinic(_clinicId: string): Promise<AuditLogRecord[]> {
    return [...this.audits];
  }

  async saveWorkflowCase(wf: DischargeWorkflowCase): Promise<DischargeWorkflowCase> {
    this.workflows.set(wf.workflowId, wf);
    return wf;
  }

  async getWorkflowCase(workflowId: string): Promise<DischargeWorkflowCase | null> {
    return this.workflows.get(workflowId) ?? null;
  }

  async listWorkflowCasesForClinic(
    clinicId: string
  ): Promise<DischargeWorkflowCase[]> {
    return Array.from(this.workflows.values())
      .filter((w) => w.clinicId === clinicId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listWorkflowCasesForPatient(
    patientId: string
  ): Promise<DischargeWorkflowCase[]> {
    return Array.from(this.workflows.values())
      .filter((w) => w.patientId === patientId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveAppointment(appt: AppointmentRecord): Promise<AppointmentRecord> {
    this.appointments.set(appt.appointmentId, appt);
    return appt;
  }

  async getAppointment(appointmentId: string): Promise<AppointmentRecord | null> {
    return this.appointments.get(appointmentId) ?? null;
  }

  async listAppointmentsForPatient(
    patientId: string
  ): Promise<AppointmentRecord[]> {
    return Array.from(this.appointments.values()).filter(
      (a) => a.patientId === patientId
    );
  }

  async listAppointmentsForClinic(_clinicId: string): Promise<AppointmentRecord[]> {
    return Array.from(this.appointments.values());
  }

  async saveConsultation(
    req: ConsultationRequestRecord
  ): Promise<ConsultationRequestRecord> {
    this.consultations.set(req.consultationId, req);
    return req;
  }

  async getConsultation(
    consultationId: string
  ): Promise<ConsultationRequestRecord | null> {
    return this.consultations.get(consultationId) ?? null;
  }

  async listConsultationsForPatient(
    patientId: string
  ): Promise<ConsultationRequestRecord[]> {
    return Array.from(this.consultations.values()).filter(
      (c) => c.patientId === patientId
    );
  }

  async listConsultationsForClinic(
    _clinicId: string
  ): Promise<ConsultationRequestRecord[]> {
    return Array.from(this.consultations.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  async addRecoveryUpdate(
    update: RecoveryUpdateRecord
  ): Promise<RecoveryUpdateRecord> {
    this.recoveryUpdates.unshift(update);
    return update;
  }

  async listRecoveryUpdatesForPatient(
    patientId: string
  ): Promise<RecoveryUpdateRecord[]> {
    return this.recoveryUpdates.filter((u) => u.patientId === patientId);
  }

  async listRecoveryUpdatesForClinic(
    _clinicId: string
  ): Promise<RecoveryUpdateRecord[]> {
    return [...this.recoveryUpdates];
  }

  async addFeedback(fb: PatientFeedbackRecord): Promise<PatientFeedbackRecord> {
    this.feedback.unshift(fb);
    return fb;
  }

  async listFeedbackForClinic(_clinicId: string): Promise<PatientFeedbackRecord[]> {
    return [...this.feedback];
  }

  async addSystemEvent(ev: SystemEventRecord): Promise<SystemEventRecord> {
    this.events.unshift(ev);
    return ev;
  }

  async markSystemEventProcessed(
    _patientId: string,
    eventId: string
  ): Promise<void> {
    const item = this.events.find((e) => e.eventId === eventId);
    if (item) item.processedBySqs = true;
  }

  async listSystemEvents(_clinicId?: string): Promise<SystemEventRecord[]> {
    return this.events.slice(0, 50);
  }
}

let sharedRepo: IDataRepository | null = null;

export function getRepository(): IDataRepository {
  if (!sharedRepo) {
    sharedRepo =
      process.env.LOCAL_DEMO_MODE === 'true'
        ? new MemoryDataRepository(true)
        : new DynamoDataRepository();
  }
  return sharedRepo;
}

export function setRepositoryForTesting(repo: IDataRepository | null): void {
  sharedRepo = repo;
}

