# SwasthaSetu AI — 2-Minute Hackathon Demo Script

**Total Time:** 2:00 minutes  
**Pre-setup:** Open SwasthaSetu AI in a clean browser window (`1280x800` or mobile viewport) with `scripts/synthetic-summaries/` ready.

---

### [0:00 – 0:20] The Problem & Accessible First Impression
- **Show:** Login screen (`English`, `हिंदी`, `मराठी` + `A / A+ / A++` text scale).
- **Say:** *"Every year, thousands of elderly and rural patients leave Indian hospitals with dense English discharge summaries they can't read—leading to missed doses, wrong schedules, and preventable readmissions. Meet **SwasthaSetu AI**: built with AWS serverless AI to turn any hospital paper into a simple recovery plan in **Marathi, Hindi, or English**, with voice, reminders, and caregiver alerts."*
- **Action:** Toggle `मराठी` and `A++` briefly to show instant large-print accessibility and point to the permanent safety disclaimer banner at the top. Switch back to `English` and sign in as **Ramesh Kulkarni (Patient)**.

### [0:20 – 0:55] Upload, OCR Safety Flagging & AI Recovery Plan
- **Show:** Upload section.
- **Action 1:** Click **"Try Sample: Blurry Low-Confidence Scan"**.
- **Say:** *"Safety first: when Amazon Textract reads a smudged scan and sees confidence below 85%, SwasthaSetu AI automatically flags the exact unclear lines for human review rather than guessing a dose."*
- **Action 2:** Click **"Try Sample: Clean Cardiac Summary"**, then switch language to **मराठी**.
- **Say:** *"On a clear summary, Step Functions runs Textract -> Comprehend Medical -> Bedrock Claude -> Dose-Integrity Guard -> Translate -> Polly. Now Mr. Kulkarni sees his Morning, Afternoon, and Night medicines, diet, and red-flag warning signs in simple Marathi, and can tap **Listen to Plan** to hear it aloud."*

### [0:55 – 1:30] Grounded Chat, Reminders & Caregiver Missed-Dose Alert
- **Action:** Ask **"Can I stop taking Aspirin and take Ibuprofen instead?"** in *Ask SwasthaSetu AI*.
- **Say:** *"Our Bedrock Q&A assistant is strictly locked to the uploaded document—it safely refuses outside dosing advice. Next, he taps **Mark Taken** for his morning Aspirin. If he misses his afternoon Clopidogrel—"* (click **Test Missed-Dose Alert**).
- **Action:** Sign out -> sign in as **Priya Kulkarni (Family Caregiver)**.
- **Say:** *"EventBridge Scheduler triggers SNS/SES so Priya immediately sees the Missed-Dose Alert and full care plan in her Family View."*

### [1:30 – 2:00] Clinic Dashboard & Architecture Close
- **Action:** Sign out -> sign in as **Dr. Anjali Deshmukh (Clinic)**.
- **Say:** *"Clinics monitor post-discharge adherence rates, missed doses, and sign off on flagged OCR scans in one place. Under the hood, everything runs in AWS CDK with KMS CMK encryption, Cognito RBAC, zero-PHI CloudWatch logging, and one-click patient data deletion. Thank you!"*

