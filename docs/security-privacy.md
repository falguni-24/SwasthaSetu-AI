# Security, Privacy & Clinical Safety Architecture

## 1. Encryption & Key Management
- **Customer-Managed KMS Key (`alias/dischargesathi-cmk`)**: Annual key rotation enabled (`enableKeyRotation: true`).
- **Encryption at Rest**: S3 Upload & Audio buckets, DynamoDB table, SQS Event Queue + DLQ, and CloudWatch Ops SNS Topic are encrypted using the CMK.
- **Encryption in Transit**: SSL-only S3 bucket policies (`enforceSSL: true`), `BlockPublicAccess.BLOCK_ALL`, and short-lived presigned URLs.

## 2. Identity, 4-Role RBAC & Consent Management
- **Amazon Cognito**: 4 User Pool Groups (`patient`, `caregiver`, `clinic`, `admin`), password reset support, and optional TOTP Multi-Factor Authentication (`Mfa.OPTIONAL`).
- **Patient Consent Enforcement (`GET/PUT /consent`)**: Patients control caregiver access to simplified plans, missed-dose alerts, appointment alerts, and anonymized hospital analytics. Revoking consent immediately blocks caregiver access in API responses and notifications.
- **Audit Trails (`GET /audit-logs`)**: Sensitive record edits, doctor verifications, workflow stage approvals/rejections, consent updates, FHIR syncs, and patient deletions create immutable `AuditLogRecord` entries.

## 3. Zero-PHI Logging & Anonymized Analytics
- **API Gateway**: `dataTraceEnabled: false`.
- **Structured Logger (`logger.ts`)**: Redacts sensitive medical/personal keys and scrubs inline email/phone strings before writing to CloudWatch Logs.
- **Analytics Isolation**: `/analytics` strips all patient names, emails, phones, and raw document text — returning strictly aggregated department and recovery counts.

## 4. Patient-Controlled Deletion & Clinical Guardrails
- `DELETE /summaries/{summaryId}` and `DELETE /me/data` wipe S3 objects, EventBridge schedules, summaries, dose logs, notifications, and chat history.
- `"Not medical advice; follow your doctor's instructions"` is shown across all pages, chat answers, PDF exports, and notifications.
- Deterministic Dose-Integrity Guard and `< 85%` OCR review flagging prevent silent medication errors.
