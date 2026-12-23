# SwasthaSetu AI — Architecture & Workflows

## High-Level AWS Serverless & AI Architecture

```mermaid
flowchart LR
    subgraph Client["SaaS Healthcare Portal (Light/Dark Mode, EN/HI/MR)"]
        React["React + Vite SPA\n(Patient | Caregiver | Doctor | Admin)"]
    end

    subgraph AuthEdge["Identity, Hosting & API Edge"]
        Amplify["AWS Amplify Hosting"]
        Cognito["Amazon Cognito\n(4 Role Groups + TOTP MFA)"]
        APIGW["API Gateway REST API\n(Cognito Authorizer, Locked CORS)"]
    end

    subgraph Storage["KMS-Encrypted Storage"]
        KMS["AWS KMS CMK\n(Auto-Rotation)"]
        S3Up["S3 Upload Bucket (SSE-KMS)"]
        S3Aud["S3 Audio Bucket (SSE-KMS)"]
        DDB["DynamoDB Single-Table\n(+ Consent, Audit, Workflows, Updates)"]
    end

    subgraph Pipelines["AWS Step Functions"]
        SFN1["AI Recovery Plan Pipeline\n(Textract -> Comprehend -> Bedrock -> Translate -> Polly -> Scheduler)"]
        SFN2["8-Stage Approval Workflow\n(Digital Summary -> Notify -> Recovery Active)"]
    end

    subgraph EventsAlerts["Real-Time Event Bus, Queues & Alerts"]
        EB["EventBridge Custom Bus\n(DischargeSathiPatientEvents)"]
        SQS["Amazon SQS + DLQ"]
        Sched["EventBridge Scheduler"]
        SNS["Amazon SNS (SMS)"]
        SES["Amazon SES (Email)"]
    end

    subgraph Insights["Analytics, FHIR & Monitoring"]
        QS["Amazon QuickSight /\nAnonymized DynamoDB Analytics"]
        HL["AWS HealthLake\n(FHIR R4 / Compatibility Layer)"]
        CW["CloudWatch Dashboard, Metrics & Alarms"]
    end

    React -->|JWT + MFA| Cognito
    React -->|REST Calls| APIGW
    React -->|Presigned PUT/GET| S3Up
    APIGW --> DDB
    APIGW --> SFN2
    APIGW --> EB
    APIGW --> QS
    APIGW --> HL
    S3Up -->|Object Created| SFN1
    SFN1 --> DDB
    SFN1 --> S3Aud
    SFN1 --> Sched --> SNS
    Sched --> SES
    EB --> SQS --> SNS
    EB --> SES
    APIGW -.->|Redacted Metrics| CW
    SQS -.->|DLQ Alarm| CW
```

## 8-Stage Hospital Discharge Workflow (Step Functions + RBAC)

1. `DOCTOR_REQUEST` — Doctor submits discharge request
2. `ADMIN_VERIFY` — Hospital Admin verifies discharge details
3. `BILLING_CLEARANCE` — Hospital Admin completes billing clearance
4. `PHARMACY_VERIFY` — Pharmacist / Clinic verifies discharge medicines
5. `DOCTOR_FINAL_APPROVAL` — Doctor grants final sign-off (triggers Step Functions stages 6–8)
6. `DIGITAL_SUMMARY_GENERATED` — Step Functions generates digital summary & QR pass
7. `PATIENT_NOTIFIED` — SNS/SES notifies patient (and consented caregiver)
8. `RECOVERY_TRACKING_ACTIVE` — Daily reminders, check-ins, and missed-dose monitoring active
