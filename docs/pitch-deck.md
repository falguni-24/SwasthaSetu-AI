# SwasthaSetu AI — 5-Slide Hackathon Pitch Outline

## Slide 1: The Post-Discharge Blind Spot
- **Hook:** Discharge papers are written in dense medical English (`Tab Clopidogrel 75 mg OD`, `STEMI post-PTCA`), yet millions of elderly and rural patients speak Marathi or Hindi and struggle with small print.
- **Impact:** Medication confusion, missed doses, and ignored red-flag warnings drive avoidable emergency readmissions.
- **Solution:** **SwasthaSetu AI** — one photo or PDF turns into a personalized, voice-enabled recovery plan with family & clinic safety nets.

## Slide 2: User Experience Built for Elderly & Rural Care
- **3 Connected Roles:**
  1. **Patient:** Large-text (`A / A+ / A++`) mobile-first plan in **Marathi, Hindi, or English**, Morning/Afternoon/Night medicine cards, voice playback, and one-tap `"Mark Taken"`.
  2. **Family Caregiver:** Shared plan view + instant SMS/Email alerts when a dose is missed.
  3. **Doctor / Clinic:** Live adherence %, missed-dose tracking, and human-in-the-loop sign-off on low-confidence OCR scans.

## Slide 3: AWS Serverless & AI Pipeline (CDK in TypeScript)
- **End-to-End Automation:** Amplify Hosting + Cognito RBAC + API Gateway/Lambda + S3 (`SSE-KMS`) -> EventBridge -> **Step Functions** (`Textract -> Comprehend Medical -> Bedrock Claude -> Translate -> Polly -> DynamoDB + EventBridge Scheduler -> SNS/SES`).
- **CloudWatch Observability:** Real-time dashboard & alarms for pipeline health with zero PHI in logs.

## Slide 4: Clinical Safety & Privacy First
- **Never Invents Doses:** Deterministic **Dose-Integrity Validator** verifies Bedrock output against Comprehend Medical & OCR tokens.
- **Human-in-the-Loop OCR:** Any Textract line `< 85%` confidence flags `NEEDS_REVIEW` for clinic sign-off.
- **Document-Only Chat & Zero-PHI Privacy:** Ask SwasthaSetu AI refuses outside medical advice, shows `"Not medical advice; follow your doctor's instructions"` on every screen, encrypts with a rotating KMS CMK, and supports one-click patient data deletion.

## Slide 5: Cost Efficiency & Scale Roadmap
- **Serverless Economics:** Free-Tier friendly; **~\$2–\$5/month** for hackathon demo and **< \$0.15/patient** at pilot scale (excluding carrier SMS).
- **Next Steps:** HL7 FHIR hospital EMR ingestion, WhatsApp two-way voice check-ins, and ASHA worker escalation for rural continuity of care.

