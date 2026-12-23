# AWS Cost Estimate & Free Tier Strategy

SwasthaSetu AI is designed to stay serverless and pay-per-use so idle cost is near zero outside of the customer-managed KMS key.

## 1. AWS Free Tier Coverage

| Service | Free Tier Allowance | Hackathon Usage |
|---|---|---|
| **Amazon Cognito** | 50,000 Monthly Active Users (Lite/Essentials) | Covered |
| **AWS Lambda** | 1,000,000 requests & 400,000 GB-seconds / month | Covered |
| **Amazon API Gateway** | 1,000,000 REST API calls / month (12 months) | Covered |
| **Amazon DynamoDB** | 25 GB storage + 25 WCU/RCU equivalent | Covered |
| **Amazon S3** | 5 GB storage, 20k GET, 2k PUT (12 months) | Covered |
| **AWS Step Functions** | 4,000 state transitions / month (Always Free) | Covered |
| **EventBridge Scheduler** | 14,000,000 invocations / month (Always Free) | Covered |
| **Amazon Textract** | 1,000 pages / month (first 3 months for new accounts) | Covered for demo |
| **Amazon Comprehend Medical** | 85,000 units / 8.5M chars (first month free trial) | Covered for demo |
| **Amazon Translate** | 2,000,000 characters / month (12 months) | Covered |
| **Amazon Polly (Neural)** | 1,000,000 characters / month (12 months) | Covered |
| **Amazon SES** | Free Tier allowance in Sandbox for verified emails | Covered |
| **Amazon CloudWatch** | 10 custom metrics & 10 alarms (Always Free) | Covered |

## 2. Pay-As-You-Go / Non-Free Items
- **AWS KMS CMK**: **\$1.00 / month** per key (+ \$0.03 per 10,000 API calls; S3 Bucket Keys reduce S3 KMS calls by ~99%).
- **Amazon Bedrock (Claude 3.5 Haiku / Haiku 4.5)**: Pay-per-token (~\$0.80–\$1.00 / 1M input tokens, ~\$4.00–\$5.00 / 1M output tokens). One discharge summary (~1,500 input + ~700 output tokens) + 3 Q&A turns costs **< \$0.015**.
- **Amazon SNS SMS**: Pay-per-SMS depending on destination carrier (no universal global free tier; typically \$0.006–\$0.08 per SMS).

## 3. Estimated Monthly Cost Scenarios

| Scenario | Volume | Estimated Monthly Total |
|---|---|---|
| **Hackathon Demo / Local + Light AWS Testing** | 20–50 summaries, 50 SMS tests | **\$2.00 – \$5.00 / month** |
| **Small Clinic Pilot (Post-Free-Tier)** | 1,000 discharges/month, 2 pages each, 3,000 Q&A turns, 6,000 SMS reminders | **~\$65 – \$140 / month** (dominated by SMS volume; Comprehend Medical `DetectEntitiesV2` single call = ~\$0.25/summary; Textract `DetectDocumentText` = \$0.003/summary) |

> **Cost Optimization Notes**:
> - Using `DetectDocumentText` instead of `AnalyzeDocument` Tables/Forms keeps Textract cost at \$0.0015/page instead of \$0.015–\$0.05/page.
> - Making one `DetectEntitiesV2` call per summary rather than per-entity ontology linking minimizes Comprehend Medical spend.
> - Running `npm run destroy` removes all stack resources (and schedules KMS key deletion after the 7-day pending window).

