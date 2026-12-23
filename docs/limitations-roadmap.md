# Known Limitations & Future Roadmap

## Current Limitations

1. **AWS HealthLake Activation Requirement**
   - **Constraint**: Provisioning a live Amazon HealthLake FHIR R4 datastore is an enterprise/account-specific action with hourly baseline billing and requires explicit setup.
   - **Current Mitigation**: SwasthaSetu AI implements a full HL7 FHIR R4 Bundle generator and AWS SigV4 HealthLake client (`backend/src/integrations/healthlake.ts`). When `HEALTHLAKE_DATASTORE_ID` is unset, it operates in **FHIR R4 Compatibility Layer** mode and clearly displays activation instructions in the UI and docs.
2. **Amazon QuickSight Account Setup**
   - **Constraint**: QuickSight requires an active QuickSight subscription, author user ARN, and dashboard ID in the target AWS account.
   - **Current Mitigation**: `/analytics` returns live anonymized DynamoDB aggregations directly to interactive React SVG charts, and automatically supplies a QuickSight Embed URL (`GenerateEmbedUrlForRegisteredUser`) when `QUICKSIGHT_DASHBOARD_ID` and `QUICKSIGHT_USER_ARN` are set.
3. **Marathi Voice Synthesis on Amazon Polly**
   - Amazon Polly supports `en-IN` and `hi-IN` (`Kajal` Neural) but lacks a native `mr-IN` voice; Marathi uses `hi-IN` Devanagari best-effort synthesis on AWS alongside browser Web Speech API (`mr-IN`).
4. **Amazon Comprehend Medical Regions**
   - Comprehend Medical is unavailable in `ap-south-1` (Mumbai); default deployment targets `us-east-1` (or cross-region `COMPREHEND_MEDICAL_REGION`).
5. **AWS SNS SMS & SES Sandboxes**
   - New AWS accounts require verifying recipient numbers/emails in SNS/SES sandboxes until production access is approved.

## Future Roadmap
- Provision live Amazon HealthLake datastore and HL7 FHIR bidirectional EMR sync.
- Two-way WhatsApp Business voice notes and pill-strip photo verification via multimodal Bedrock vision.
- Community ASHA health worker escalation tier for rural home-care follow-ups.
