# Why Each AWS Service Was Chosen

| Functionality | AWS Service | Why Chosen in SwasthaSetu AI |
|---|---|---|
| **AI Assistant & Plain Language** | **Amazon Bedrock (Claude)** | Generates plain-language discharge explanations and grounded document-only Q&A via `Converse` API without model hosting overhead. |
| **Document OCR** | **Amazon Textract** | Extracts text & per-line confidence scores (`< 85%` flagged for review) from PDFs, prescriptions, and photos. |
| **Clinical Entity Extraction** | **Amazon Comprehend Medical** | Parses medications, dosages, frequencies, and medical conditions for deterministic Dose-Integrity verification. |
| **Translation & Voice** | **Amazon Translate + Amazon Polly** | Translates instructions to Hindi/Marathi and generates spoken MP3s (`en-IN`, `hi-IN`). |
| **File Storage** | **Amazon S3 (SSE-KMS)** | Direct browser presigned uploads/downloads for summaries and audio files. |
| **Database** | **Amazon DynamoDB (SSE-KMS)** | Single-table storage for profiles, summaries, doses, 8-stage workflows, consent, audit logs, appointments, and events. |
| **Authentication & MFA** | **Amazon Cognito** | Role-based access across `patient`, `caregiver`, `clinic` (Doctor), and `admin` (Hospital Admin) groups with optional TOTP MFA and password reset. |
| **API & Compute** | **API Gateway + AWS Lambda (Node.js 24)** | Serverless REST API with Cognito Authorizer, strict CORS, throttling, and least-privilege IAM roles. |
| **Workflow Automation** | **AWS Step Functions** | Orchestrates both the AI extraction pipeline and the 8-stage discharge approval completion stages. |
| **Notifications & Scheduling** | **EventBridge Scheduler + SNS + SES** | Schedules daily medicine and follow-up reminders and sends caregiver missed-dose alerts after checking consent. |
| **Real-Time Event System** | **Amazon EventBridge + SQS (+ DLQ)** | Decouples `DischargeApproved`, `DocumentUploaded`, `DoctorVerificationCompleted`, `FollowUpScheduled`, `AppointmentMissed`, and `RecoveryUpdateSubmitted` with SQS retries and dead-letter alarming. |
| **Encryption** | **AWS KMS** | Customer-managed key with annual rotation encrypting S3, DynamoDB, SQS, and SNS. |
| **Monitoring** | **Amazon CloudWatch** | Live system health API (`GetMetricData` / `DescribeAlarms`), dashboard widgets, and alarms for API 5xx, Step Functions failures, and SQS DLQ depth. |
| **Healthcare Records** | **AWS HealthLake (FHIR R4)** | Exports/syncs `Patient`, `DocumentReference`, `Condition`, `MedicationRequest`, and `CarePlan` bundles via AWS SigV4 when `HEALTHLAKE_DATASTORE_ID` is configured, with a standards-compliant FHIR R4 compatibility layer fallback. |
| **Analytics** | **Amazon QuickSight + DynamoDB Aggregations** | Serves anonymized hospital discharge, follow-up, and satisfaction metrics, supporting QuickSight dashboard embedding via `GenerateEmbedUrlForRegisteredUser`. |
