import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';

describe('SwasthaSetu AI Accessible Shell (Milestone 1)', () => {
  beforeAll(async () => {
    await Promise.all([
      import('../src/pages/HomeShellPage'),
      import('../src/components/VoiceAssistantModal'),
      import('../src/utils/voiceReader'),
      import('../src/i18n/localizeEntities'),
    ]);
  }, 15000);
  beforeEach(() => {
    let mockSummaries: unknown[] = [];
    const mockAuthUsers = new Map<
      string,
      {
        userId: string;
        email: string;
        password: string;
        fullName: string;
        role: string;
        preferredLanguage: string;
      }
    >();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/auth/register')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as {
            email: string;
            password: string;
            fullName: string;
            role?: string;
            preferredLanguage?: string;
          };
          const email = body.email.trim().toLowerCase();
          const rec = {
            userId: `user-${email.split('@')[0]}`,
            email,
            password: body.password,
            fullName: body.fullName,
            role: body.role ?? 'patient',
            preferredLanguage: body.preferredLanguage ?? 'en',
          };
          mockAuthUsers.set(email, rec);
          return new Response(
            JSON.stringify({
              profile: { ...rec, updatedAt: new Date().toISOString() },
              persona: rec,
            }),
            { status: 201 }
          );
        }
        if (url.endsWith('/auth/login')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as {
            email: string;
            password: string;
          };
          const rec = mockAuthUsers.get(body.email.trim().toLowerCase());
          if (!rec) {
            return new Response(
              JSON.stringify({
                error: 'No account found for this email.',
                code: 'ACCOUNT_NOT_FOUND',
              }),
              { status: 404 }
            );
          }
          if (rec.password !== body.password) {
            return new Response(
              JSON.stringify({
                error: 'Incorrect email or password.',
                code: 'INVALID_CREDENTIALS',
              }),
              { status: 401 }
            );
          }
          return new Response(
            JSON.stringify({
              profile: { ...rec, updatedAt: new Date().toISOString() },
              persona: rec,
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/auth/forgot-password')) {
          return new Response(
            JSON.stringify({ sent: true, demoResetCode: '482910' }),
            { status: 200 }
          );
        }
        if (url.endsWith('/auth/reset-password')) {
          const body = JSON.parse(String(init?.body ?? '{}')) as {
            email: string;
            code: string;
            newPassword: string;
          };
          const rec = mockAuthUsers.get(body.email.trim().toLowerCase());
          if (rec && body.code === '482910') {
            rec.password = body.newPassword;
          }
          return new Response(JSON.stringify({ reset: true }), { status: 200 });
        }
        if (!url.endsWith('/system/health') && url.endsWith('/health')) {
          return new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
        }
        if (url.endsWith('/doses')) {
          return new Response(
            JSON.stringify({
              doses: [
                {
                  doseId: 'dose-1',
                  summaryId: 'sum-test-1',
                  patientId: 'patient-ramesh',
                  date: '2026-12-21',
                  slot: 'morning',
                  medicationName: 'Aspirin',
                  dosage: '75 mg',
                  scheduledTime: '08:30',
                  status: 'PENDING',
                  caregiverAlerted: false,
                },
              ],
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/notifications')) {
          return new Response(JSON.stringify({ notifications: [] }), { status: 200 });
        }
        if (url.endsWith('/workflow')) {
          return new Response(
            JSON.stringify({
              workflows: [
                {
                  workflowId: 'wf-1',
                  patientId: 'patient-ramesh',
                  patientName: 'Ramesh Kulkarni',
                  clinicId: 'clinic-city-care',
                  department: 'Cardiology',
                  currentStageIndex: 1,
                  overallStatus: 'PENDING',
                  stages: [
                    {
                      stageId: 'DOCTOR_REQUEST',
                      label: '1. Doctor Submits Discharge Request',
                      requiredRole: 'clinic',
                      status: 'COMPLETED',
                    },
                    {
                      stageId: 'ADMIN_VERIFY',
                      label: '2. Admin Verifies Discharge Details',
                      requiredRole: 'admin',
                      status: 'PENDING',
                    },
                  ],
                  history: [],
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              ],
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/appointments')) {
          return new Response(JSON.stringify({ appointments: [] }), { status: 200 });
        }
        if (url.endsWith('/consultations')) {
          return new Response(JSON.stringify({ consultations: [] }), { status: 200 });
        }
        if (url.endsWith('/recovery-updates')) {
          return new Response(JSON.stringify({ updates: [] }), { status: 200 });
        }
        if (url.endsWith('/feedback')) {
          return new Response(JSON.stringify({ feedback: [] }), { status: 200 });
        }
        if (url.includes('/analytics')) {
          return new Response(
            JSON.stringify({
              analyticsMode: 'aws-dynamodb-aggregated',
              range: '30d',
              anonymized: true,
              summaryStats: {
                totalDischargedPatients: 4,
                totalDocuments: 4,
                followUpCompletionPercent: 88,
                pendingDischargeApprovals: 1,
                averageSatisfactionRating: 4.8,
                feedbackCount: 2,
                averageRecoveryPainScore: 2.3,
                improvingCount: 2,
              },
              dailyDischarges: [{ date: '2026-12-21', count: 4 }],
              departmentStats: [{ department: 'Cardiology', dischargedCount: 2 }],
              recoveryTrend: [{ label: 'Check-in 1', painLevel: 3, status: 'improving' }],
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/system/health')) {
          return new Response(
            JSON.stringify({
              source: 'local-cloudwatch-simulator',
              systemStatus: 'HEALTHY',
              api5xxCount: 0,
              apiAvgLatencyMs: 14,
              alarms: [
                {
                  name: 'DischargeSathi-Pipeline-Failures',
                  state: 'OK',
                  reason: '4 summaries processed',
                },
                {
                  name: 'DischargeSathi-Api-5xx',
                  state: 'OK',
                  reason: '12 requests served',
                },
                {
                  name: 'DischargeSathi-Events-DLQ-NonEmpty',
                  state: 'OK',
                  reason: '3 updates delivered',
                },
              ],
              serviceDetails: [
                {
                  id: 'pipeline',
                  status: 'OK',
                  reason: '4 summaries processed',
                  metrics: { processedCount: 4, needsReviewCount: 0, failedCount: 0 },
                },
                {
                  id: 'portal',
                  status: 'OK',
                  reason: '12 requests served',
                  metrics: {
                    requestsServed: 12,
                    avgLatencyMs: 14,
                    error5xxCount: 0,
                    activeWorkflows: 1,
                  },
                },
                {
                  id: 'reminders',
                  status: 'OK',
                  reason: '3 updates delivered',
                  metrics: {
                    eventsDelivered: 3,
                    pendingRetries: 0,
                    scheduledFollowUps: 1,
                    auditRecords: 2,
                  },
                },
              ],
              recentEventsCount: 3,
              lastCheckedAt: new Date().toISOString(),
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/events')) {
          return new Response(JSON.stringify({ events: [] }), { status: 200 });
        }
        if (url.includes('/fhir/bundle')) {
          return new Response(
            JSON.stringify({ bundle: { resourceType: 'Bundle', entry: [] }, healthLakeConfigured: false }),
            { status: 200 }
          );
        }
        if (url.endsWith('/consent')) {
          return new Response(
            JSON.stringify({
              consent: {
                patientId: 'patient-ramesh',
                sharePlanWithCaregiver: true,
                shareMissedDoseAlerts: true,
                shareAppointmentsWithCaregiver: true,
                allowAnonymizedAnalytics: true,
                updatedAt: new Date().toISOString(),
              },
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/audit-logs')) {
          return new Response(JSON.stringify({ auditLogs: [] }), { status: 200 });
        }
        if (url.endsWith('/clinic/dashboard')) {
          return new Response(
            JSON.stringify({
              clinicId: 'clinic-city-care',
              metrics: {
                dischargedPatients: 1,
                totalSummaries: 1,
                needsReviewCount: 1,
                overallAdherencePercent: 75,
                totalTaken: 3,
                totalMissed: 1,
                totalPending: 0,
              },
              patients: [
                {
                  patientId: 'patient-ramesh',
                  patientName: 'Ramesh Kulkarni',
                  preferredLanguage: 'mr',
                  summaryCount: 1,
                  latestSummaryId: 'sum-test-1',
                  latestFileName: 'blurry.png',
                  latestStatus: 'NEEDS_REVIEW',
                  ocrConfidenceAvg: 78.4,
                  needsHumanReview: true,
                  doctorVerified: false,
                  lowConfidenceFlags: [],
                  takenCount: 3,
                  missedCount: 1,
                  pendingCount: 0,
                  adherenceRatePercent: 75,
                },
              ],
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/chat')) {
          if (!init?.method || init.method === 'GET') {
            return new Response(JSON.stringify({ messages: [] }), { status: 200 });
          }
          return new Response(
            JSON.stringify({
              message: {
                messageId: 'chat-1',
                summaryId: 'sum-test-1',
                question: 'Can I stop taking Aspirin?',
                answer:
                  'I can only answer based on your uploaded discharge summary. Please contact your doctor.',
                groundedCitation: 'Outside document scope',
                refusedOutsideScope: true,
                createdAt: new Date().toISOString(),
              },
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/summaries') && (!init?.method || init.method === 'GET')) {
          return new Response(JSON.stringify({ summaries: mockSummaries }), { status: 200 });
        }
        if (url.endsWith('/summaries/upload-url')) {
          return new Response(
            JSON.stringify({
              summaryId: 'sum-test-1',
              uploadUrl: 'http://127.0.0.1:3001/local-upload/sum-test-1',
              summary: {
                summaryId: 'sum-test-1',
                patientId: 'patient-ramesh',
                clinicId: 'clinic-city-care',
                fileName: 'blurry_handwritten_scan.png',
                contentType: 'image/png',
                s3Key: 'uploads/patient-ramesh/sum-test-1/blurry.png',
                status: 'UPLOADED',
                needsHumanReview: false,
                doctorVerified: false,
                lowConfidenceFlags: [],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            }),
            { status: 201 }
          );
        }
        if (url.includes('/local-upload/')) {
          return new Response(JSON.stringify({ uploaded: true }), { status: 200 });
        }
        if (url.endsWith('/process')) {
          const processedSummary = {
            summaryId: 'sum-test-1',
            patientId: 'patient-ramesh',
            clinicId: 'clinic-city-care',
            fileName: 'blurry_handwritten_scan.png',
            contentType: 'image/png',
            s3Key: 'uploads/patient-ramesh/sum-test-1/blurry.png',
            status: 'NEEDS_REVIEW',
            ocrConfidenceAvg: 78.4,
            needsHumanReview: true,
            doctorVerified: false,
            lowConfidenceFlags: [
              {
                lineNumber: 4,
                text: 'Tab Metf0rmin 500 mg (unclear smudge)',
                confidence: 68.4,
                reason: 'OCR confidence 68.4% is below 85% safety threshold',
              },
            ],
            ocrText: 'Tab Metf0rmin 500 mg (unclear smudge)',
            plans: {
              en: {
                language: 'en',
                diagnosisSummary: 'Treated for Pneumonia and Type 2 DM.',
                medications: [
                  {
                    name: 'Amoxicillin-Clavulanate',
                    dosage: '625 mg',
                    frequency: 'BD',
                    slot: 'morning',
                    timingNote: 'Morning dose',
                    confidenceVerified: true,
                  },
                ],
                dietInstructions: ['Drink warm fluids'],
                activityInstructions: ['Rest well'],
                warningSigns: ['High fever', 'Shortness of breath'],
              },
              mr: {
                language: 'mr',
                diagnosisSummary: 'तुमच्यावर न्यूमोनियासाठी उपचार झाले आहेत.',
                medications: [
                  {
                    name: 'Amoxicillin-Clavulanate',
                    dosage: '625 mg',
                    frequency: 'BD',
                    slot: 'morning',
                    timingNote: 'सकाळी नाश्त्यानंतर घ्या',
                    confidenceVerified: true,
                  },
                ],
                dietInstructions: ['गरम पाणी प्या'],
                activityInstructions: ['विश्रांती घ्या'],
                warningSigns: ['तीव्र ताप'],
              },
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          mockSummaries = [processedSummary];
          return new Response(JSON.stringify({ summary: processedSummary }), { status: 200 });
        }
        const headers = (init?.headers ?? {}) as Record<string, string>;
        const rawDemo = headers['X-Demo-User'] ?? '{}';
        const parsed = JSON.parse(rawDemo) as {
          userId?: string;
          email?: string;
          role?: string;
        };
        const registered = Array.from(mockAuthUsers.values()).find(
          (u) => u.userId === parsed.userId
        );
        if (registered) {
          return new Response(
            JSON.stringify({
              profile: {
                userId: registered.userId,
                email: registered.email,
                fullName: registered.fullName,
                role: registered.role,
                preferredLanguage: registered.preferredLanguage,
                updatedAt: new Date().toISOString(),
              },
            }),
            { status: 200 }
          );
        }
        const role = parsed.role ?? 'patient';
        return new Response(
          JSON.stringify({
            profile: {
              userId: parsed.userId ?? 'patient-ramesh',
              email: parsed.email ?? 'demo@demo.local',
              fullName:
                role === 'admin'
                  ? 'Vikram Joshi'
                  : role === 'clinic'
                  ? 'Dr. Anjali Deshmukh'
                  : role === 'caregiver'
                  ? 'Priya Kulkarni'
                  : 'Ramesh Kulkarni',
              role,
              preferredLanguage: role === 'clinic' || role === 'admin' ? 'en' : 'mr',
              updatedAt: new Date().toISOString(),
            },
          }),
          { status: 200 }
        );
      })
    );
  });

  it('switches UI text cleanly across English, Hindi, and Marathi without top safety banner', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.queryByText(/Not medical advice; follow your doctor's instructions/i)
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Your simple recovery guide after hospital discharge/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'हिंदी' }));
    expect(
      screen.getByText(/अस्पताल से छुट्टी के बाद आपकी आसान रिकवरी मार्गदर्शिका/)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'मराठी' }));
    expect(
      screen.getByText(/रुग्णालयातून सुट्टी झाल्यावर तुमचा सोपा काळजी मार्गदर्शक/)
    ).toBeInTheDocument();
  });

  it('renders clean header bar without text size or animations toggles', async () => {
    render(<App />);

    expect(screen.queryByRole('group', { name: /Text Size/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Animations:/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Toggle dark mode/i })).toBeInTheDocument();
    const voiceBtn = screen.getByRole('button', { name: /Voice navigation/i });
    expect(voiceBtn).toBeInTheDocument();
    expect(voiceBtn.textContent).toBe('');
    expect(screen.queryByText(/Trusted Recovery Companion/i)).not.toBeInTheDocument();
  });

  it('signs into patient, caregiver, and clinic demo roles with distinct views', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Dr\. Anjali Deshmukh/i }));
    expect(await screen.findByText(/Clinic & Doctor Dashboard/i)).toBeInTheDocument();
    expect((await screen.findAllByText(/75%/)).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /Sign Out/i }));
    await user.click(screen.getByRole('button', { name: /Priya Kulkarni/i }));
    expect(
      await screen.findByText(/Caregiver Family View|कुटुंब काळजी डॅशबोर्ड/i)
    ).toBeInTheDocument();
  });

  it('flags low-confidence OCR discharge summaries for human review', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Ramesh Kulkarni/i }));
    await user.click(await screen.findByRole('button', { name: 'English' }));

    await user.click(
      screen.getByRole('button', { name: /Try Sample: Blurry Unclear Scan/i })
    );

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThan(0);
    expect(await screen.findByText(/68\.4%/)).toBeInTheDocument();
    expect(await screen.findByText(/Amoxicillin-Clavulanate/)).toBeInTheDocument();
    expect(await screen.findByText(/Warning Signs: Call Doctor Immediately/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'मराठी' }));
    expect(await screen.findByText(/धोक्याची लक्षणे: ताबडतोब डॉक्टरांना कॉल करा/)).toBeInTheDocument();
  });

  it('supports dark mode toggle, Hospital Admin analytics, 8-stage workflow, and QR discharge card', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Toggle dark mode/i }));
    expect(document.documentElement.dataset.theme).toBe('dark');

    await user.click(screen.getByRole('button', { name: /Vikram Joshi/i }));
    expect(await screen.findByText(/Hospital Patient Recovery Analytics/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/8-Stage Hospital Discharge Progress/i)
    ).toBeInTheDocument();

    // Verify expanded specialty departments (Neurology, Gynecology & Obstetrics, Pediatrics, etc.)
    const filterSelect = screen.getByLabelText(/Filter by department/i);
    expect(filterSelect).toHaveTextContent(/Neurology/);
    expect(filterSelect).toHaveTextContent(/Gynecology & Obstetrics/);
    expect(filterSelect).toHaveTextContent(/Pediatrics/);

    // Verify interactive Hospital Care System Status service expansion & Run Health Check
    await user.click(screen.getByRole('button', { name: /Health Records & Activity/i }));
    expect(await screen.findByText(/Hospital Care System Status/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Document Processing Service/i }));
    expect(await screen.findByText(/Documents Processed/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Run Health Check/i }));
    expect(await screen.findByText(/Live system check passed/i)).toBeInTheDocument();
  });

  it('translates doctor/patient names, workflows, and opens interactive Voice Assistant in Hindi & Marathi', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'हिंदी' }));
    expect((await screen.findAllByText(/डॉ\. अंजलि देशमुख/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/रमेश कुलकर्णी/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/विक्रम जोशी/).length).toBeGreaterThan(0);

    // Open Voice Assistant and run a quick voice command
    await user.click(screen.getByRole('button', { name: /Voice navigation/i }));
    expect(await screen.findByText(/स्वस्थसेतु AI आवाज़ सहायक/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /मराठी निवडा|मराठी चुनें/i }));
    expect((await screen.findAllByText(/डॉ\. अंजली देशमुख/)).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Close modal' }));

    // Sign in as Patient and test custom data form + Voice Assistant full-content readout
    await user.click(screen.getByRole('button', { name: 'English' }));
    await user.click(screen.getByRole('button', { name: /Ramesh Kulkarni/i }));
    await user.click(await screen.findByRole('button', { name: 'English' }));
    await user.click(screen.getByRole('button', { name: /\+ Enter My Own Data/i }));
    await user.type(screen.getByLabelText(/Patient Name/i), 'Suresh Patil');
    await user.type(screen.getByLabelText(/Plain-Language Diagnosis Summary/i), 'Viral Fever Recovery');
    await user.click(screen.getByRole('button', { name: /Save & Generate Recovery Plan/i }));

    expect(await screen.findByText(/What Happened \(Plain Language\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Voice navigation/i }));
    await user.click(screen.getByRole('button', { name: /Read Everything on Screen Aloud/i }));
    expect(await screen.findByText(/Reading your complete dashboard summary/i)).toBeInTheDocument();
  }, 15000);

  it('supports email & password sign up, sign in, unregistered email guidance, and password reset without Cognito config errors', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/^Email Address$/i), 'falgunijamadar64@gmail.com');
    await user.type(screen.getByLabelText(/^Password$/i), 'Falguni@123');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(
      screen.queryByText(/Cognito User Pool is not configured/i)
    ).not.toBeInTheDocument();
    expect(
      await screen.findByText(/No account found for this email yet/i)
    ).toBeInTheDocument();

    // One-click switch preserves email & password
    await user.click(
      screen.getByRole('button', { name: /Create Account with This Email/i })
    );
    await user.type(screen.getByLabelText(/^Full Name$/i), 'Falguni Jamadar');
    await user.click(
      screen.getByRole('button', { name: /Create Patient Account/i })
    );

    expect(await screen.findByText(/Namaste, Falguni Jamadar/i)).toBeInTheDocument();

    // Sign out -> Reset password -> Sign in with updated password
    await user.click(screen.getByRole('button', { name: /Sign Out/i }));
    await user.type(screen.getByLabelText(/^Email Address$/i), 'falgunijamadar64@gmail.com');
    await user.click(screen.getByRole('button', { name: /Forgot Password\?/i }));
    expect(await screen.findByText(/482910/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^New Password/i), 'FalguniUpdated@456');
    await user.click(screen.getByRole('button', { name: /Update Password/i }));
    expect(
      await screen.findByText(/Password updated successfully/i)
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Password$/i), 'FalguniUpdated@456');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));
    expect(await screen.findByText(/Namaste, Falguni Jamadar/i)).toBeInTheDocument();
  }, 15000);

  it('renders Sathi mascot, always-on animations, Adherence Ring, Streak, Snooze, Call Doctor, and Caregiver Heartbeat', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('img', { name: /Sathi doctor buddy mascot/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Animations:/i })).not.toBeInTheDocument();
    expect(document.documentElement.dataset.animations).toBe('on');

    // Sign in as Patient and verify personal Sathi greeting + Adherence Ring + Streak + Snooze + Call Doctor
    await user.click(screen.getByRole('button', { name: /Ramesh Kulkarni/i }));
    await user.click(await screen.findByRole('button', { name: 'English' }));

    expect(await screen.findByText(/Namaskar Ramesh Kulkarni-ji!/i)).toBeInTheDocument();
    expect(await screen.findByText(/Today’s Adherence Ring/i)).toBeInTheDocument();
    expect(await screen.findByText(/3-day streak/i)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Snooze/i })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Call Doctor/i })).toBeInTheDocument();

    // Verify Caregiver live heartbeat
    await user.click(screen.getByRole('button', { name: /Sign Out/i }));
    await user.click(screen.getByRole('button', { name: /Priya Kulkarni/i }));
    await user.click(await screen.findByRole('button', { name: 'English' }));
    expect(await screen.findByText(/Family Live Heartbeat/i)).toBeInTheDocument();
  });
});

