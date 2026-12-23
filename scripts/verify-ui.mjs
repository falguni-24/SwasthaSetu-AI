import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const argMilestone = process.argv.find((a) => a.startsWith('--milestone='));
const milestone = argMilestone ? argMilestone.split('=')[1] : '1';
const argOutDir = process.argv.find((a) => a.startsWith('--out='));
const outDir = argOutDir
  ? argOutDir.slice('--out='.length)
  : path.join(ROOT, 'screenshots');

fs.mkdirSync(outDir, { recursive: true });

async function waitForUrl(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function launchBrowser() {
  for (const channel of ['msedge', 'chrome', undefined]) {
    try {
      return await chromium.launch({
        headless: true,
        ...(channel ? { channel } : {}),
      });
    } catch {
      // try next channel
    }
  }
  throw new Error('Could not launch headless Edge/Chrome/Chromium');
}

async function checkNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2
  );
  if (overflow) {
    throw new Error(`Horizontal overflow detected at ${label}`);
  }
}

async function main() {
  const serverJs = path.join(ROOT, 'backend', 'dist', 'local-server', 'server.js');
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');

  const backend = spawn(process.execPath, [serverJs], {
    cwd: path.join(ROOT, 'backend'),
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, LOCAL_DEMO_MODE: 'true' },
  });
  backend.stdout.on('data', (d) => process.stdout.write(`[backend] ${d}`));
  backend.stderr.on('data', (d) => process.stderr.write(`[backend-err] ${d}`));
  backend.on('exit', (code) => console.log(`[backend] exited with ${code}`));

  const frontend = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', '5173'], {
    cwd: path.join(ROOT, 'frontend'),
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      VITE_DEMO_MODE: 'true',
      VITE_API_BASE_URL: 'http://127.0.0.1:3001',
    },
  });
  frontend.stdout.on('data', (d) => process.stdout.write(`[frontend] ${d}`));
  frontend.stderr.on('data', (d) => process.stderr.write(`[frontend-err] ${d}`));
  frontend.on('exit', (code) => console.log(`[frontend] exited with ${code}`));

  let browser;
  try {
    await waitForUrl('http://127.0.0.1:3001/health');
    await waitForUrl('http://127.0.0.1:5173/');

    browser = await launchBrowser();
    const context = await browser.newContext({
      viewport: { width: 1280, height: 860 },
    });
    const page = await context.newPage();

    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });

    const snap = async (name) => {
      await page.waitForTimeout(180);
      await page.evaluate(() => window.scrollTo(0, 0));
      const file = path.join(outDir, `m${milestone}-${name}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log(`Captured: ${file}`);
    };

    if (milestone === '1') {
      await page.getByRole('heading', { name: /Welcome to SwasthaSetu AI/i }).waitFor({ state: 'visible' });
      await checkNoHorizontalOverflow(page, 'm1-login-en');
      await snap('login-en');

      await page.getByRole('button', { name: 'मराठी' }).click();
      await checkNoHorizontalOverflow(page, 'm1-login-mr-xl');
      await snap('login-mr-xl');

      await page.getByRole('button', { name: 'English' }).click();
      await page.getByRole('button', { name: /Ramesh Kulkarni/i }).click();
      await page.waitForSelector('h1:has-text("रमेश कुलकर्णी")');
      await page.getByRole('button', { name: 'English' }).click();
      await page.waitForSelector('h1:has-text("Ramesh Kulkarni")');
      await page.waitForSelector('text=Service Ready');
      await checkNoHorizontalOverflow(page, 'm1-patient-desktop');
      await snap('patient-desktop');

      await page.setViewportSize({ width: 390, height: 844 });
      await checkNoHorizontalOverflow(page, 'm1-patient-mobile');
      await snap('patient-mobile');

      await page.setViewportSize({ width: 1280, height: 860 });
      await page.getByRole('button', { name: /Sign Out/i }).click();
      await page.getByRole('button', { name: /Dr\. Anjali Deshmukh/i }).click();
      await page.waitForSelector('text=Clinic & Doctor Dashboard');
      await checkNoHorizontalOverflow(page, 'm1-clinic-desktop');
      await snap('clinic-desktop');
    } else if (milestone === '2') {
      await page.getByRole('button', { name: /Ramesh Kulkarni/i }).click();
      await page.waitForSelector('h1:has-text("Ramesh Kulkarni")');
      await page.getByRole('button', { name: 'English' }).click();

      await page.getByRole('button', { name: /Try Sample: Clean Cardiac Summary/i }).click();
      await page.waitForSelector('text=Document Clear (High Clarity)');
      await checkNoHorizontalOverflow(page, 'm2-clean-ocr');
      await snap('upload-clean-ocr');

      await page.getByRole('button', { name: /Try Sample: Blurry Unclear Scan/i }).click();
      await page.waitForSelector('text=Doctor Review Needed');
      await checkNoHorizontalOverflow(page, 'm2-blurry-ocr');
      await snap('upload-blurry-ocr-flagged');
    } else if (milestone === '3') {
      await page.getByRole('button', { name: /Ramesh Kulkarni/i }).click();
      await page.waitForSelector('h1:has-text("Ramesh Kulkarni")');
      await page.getByRole('button', { name: 'English' }).click();

      await page.getByRole('button', { name: /Try Sample: Clean Cardiac Summary/i }).click();
      await page.waitForSelector('text=Your Simple Recovery Plan & Audio Guide');
      await page.waitForSelector('text=Aspirin');
      await checkNoHorizontalOverflow(page, 'm3-plan-en');
      await snap('plan-en');

      await page.getByRole('button', { name: 'मराठी' }).click();
      await page.waitForSelector('text=तुमची सोपी काळजी योजना आणि आवाज');
      await checkNoHorizontalOverflow(page, 'm3-plan-mr');
      await snap('plan-mr');
    } else if (milestone === '4') {
      await page.getByRole('button', { name: /Ramesh Kulkarni/i }).click();
      await page.waitForSelector('h1:has-text("Ramesh Kulkarni")');
      await page.getByRole('button', { name: 'English' }).click();
      await page.getByRole('button', { name: /Try Sample: Clean Cardiac Summary/i }).click();
      await page.waitForSelector('text=Today’s Medicine Schedule & Reminders');

      await page.getByRole('button', { name: /Mark Taken/i }).first().click();
      await page.waitForSelector('text=Taken');
      await page.getByRole('button', { name: /Test Missed-Dose Alert/i }).first().click();
      await page.waitForSelector('text=Caregiver Alert: Missed Dose Detected');
      await checkNoHorizontalOverflow(page, 'm4-patient-reminders');
      await snap('patient-reminders');

      await page.getByRole('button', { name: /Sign Out/i }).click();
      await page.getByRole('button', { name: /Priya Kulkarni/i }).click();
      await page.waitForSelector('h1:has-text("Priya Kulkarni")');
      await page.getByRole('button', { name: 'English' }).click();
      await page.waitForSelector('text=Family Caregiver Live Adherence & Alerts');
      await page.waitForSelector('text=Caregiver Alert: Missed Dose Detected');
      await checkNoHorizontalOverflow(page, 'm4-caregiver-alert');
      await snap('caregiver-alert');
    } else if (milestone === '5') {
      await page.getByRole('button', { name: /Ramesh Kulkarni/i }).click();
      await page.waitForSelector('h1:has-text("Ramesh Kulkarni")');
      await page.getByRole('button', { name: 'English' }).click();
      await page.getByRole('button', { name: /Try Sample: Blurry Unclear Scan/i }).click();
      await page.waitForSelector('text=Ask SwasthaSetu AI');

      await page.getByRole('button', { name: /What medicine should I take in the morning/i }).click();
      await page.waitForSelector('text=Amoxicillin-Clavulanate');
      await page.getByRole('button', { name: /Can I stop taking Aspirin/i }).click();
      await page.waitForSelector('text=Please Ask Your Doctor Directly');
      await checkNoHorizontalOverflow(page, 'm5-patient-chat');
      await snap('patient-chat');

      await page.getByRole('button', { name: /Sign Out/i }).click();
      await page.getByRole('button', { name: /Dr\. Anjali Deshmukh/i }).click();
      await page.waitForSelector('text=Discharged Patients');
      await page.waitForSelector('text=Verify & Approve Summary');
      await checkNoHorizontalOverflow(page, 'm5-clinic-dashboard');
      await snap('clinic-dashboard');

      await page.getByRole('button', { name: /Verify & Approve Summary/i }).click();
      await page.waitForSelector('text=Verified by Doctor');
      await snap('clinic-verified');
    } else if (milestone === '6') {
      await page.getByRole('button', { name: /Ramesh Kulkarni/i }).click();
      await page.waitForSelector('h1:has-text("Ramesh Kulkarni")');
      await page.getByRole('button', { name: 'English' }).click();

      const pdfPath = path.join(
        ROOT,
        'scripts',
        'synthetic-summaries',
        '02_type2_diabetes_hypoglycemia.pdf'
      );
      await page.locator('input[type="file"]').setInputFiles(pdfPath);
      await page.waitForSelector('text=Metformin');
      await page.waitForSelector('text=Glimepiride');
      await checkNoHorizontalOverflow(page, 'm6-diabetes-pdf-e2e');
      await snap('diabetes-pdf-e2e');

      await page.getByRole('button', { name: /Delete All My Health Data/i }).click();
      await page.waitForSelector('text=All uploaded summaries, audio files');
      await snap('data-erased');
    } else if (milestone === 'upgrade') {
      // 1. Login screen with 4 roles (Patient, Caregiver, Doctor, Hospital Admin) + Email/Password Sign Up & Sign In
      await page.waitForSelector('text=Vikram Joshi');
      await checkNoHorizontalOverflow(page, 'upgrade-login-light');
      await snap('upgrade-login-light');

      // Test local Email & Password registration -> auto sign-in -> sign-out -> password login
      await page.getByRole('button', { name: /New patient\? Create account/i }).click();
      await page.getByLabel('Full Name', { exact: true }).fill('Falguni Jamadar');
      await page.getByLabel('Email Address', { exact: true }).fill('falgunijamadar64@gmail.com');
      await page.getByLabel('Password', { exact: true }).fill('Falguni@123');
      await page.getByRole('button', { name: /Create Patient Account/i }).click();
      await page.waitForSelector('h1:has-text("Falguni Jamadar")');
      await page.getByRole('button', { name: /Sign Out/i }).click();

      await page.getByLabel('Email Address', { exact: true }).fill('falgunijamadar64@gmail.com');
      await page.getByLabel('Password', { exact: true }).fill('Falguni@123');
      await page.getByRole('button', { name: /^Sign In$/i }).click();
      await page.waitForSelector('h1:has-text("Falguni Jamadar")');
      await page.getByRole('button', { name: /Sign Out/i }).click();

      // 2. Sign in as Patient, upload PDF, verify Sathi mascot + Adherence Ring + Plan waveform
      await page.getByRole('button', { name: /Ramesh Kulkarni/i }).click();
      await page.waitForSelector('h1:has-text("रमेश कुलकर्णी")');
      await page.getByRole('button', { name: 'English' }).click();
      await page.waitForSelector('h1:has-text("Ramesh Kulkarni")');
      await page.waitForSelector('text=Namaskar Ramesh Kulkarni-ji!');
      await page.getByRole('button', { name: /Try Sample: Clean Cardiac Summary/i }).click();
      await page.waitForSelector('text=Your Simple Recovery Plan & Audio Guide');
      await page.waitForSelector('text=Today’s Adherence Ring');
      await page.getByRole('button', { name: /Mark Taken/i }).first().click();
      await page.waitForSelector('text=1 of 4 doses taken');
      await snap('upgrade-patient-plan-ring');

      await page.getByRole('button', { name: /Digital QR Card/i }).click();
      await page.waitForSelector('text=VERIFIED DISCHARGE PASS');
      await snap('upgrade-qr-card');
      await page.getByRole('button', { name: 'Close modal' }).click();

      // Test Appointments & Check-ins tab
      await page.getByRole('button', { name: /Appointments & Check-Ins/i }).click();
      await page.waitForSelector('text=Daily Recovery Check-In & Timeline');
      await page.getByRole('button', { name: /Submit Recovery Check-In/i }).click();
      await page.locator('.timeline-item:has-text("IMPROVING")').first().waitFor({ state: 'visible' });
      await snap('upgrade-patient-care-timeline');

      // Test Consent, MFA & Audit tab
      await page.getByRole('button', { name: /Privacy & Consent/i }).click();
      await page.waitForSelector('text=Patient Consent & Caregiver Access Permissions');
      await snap('upgrade-consent-audit');

      // 3. Sign out -> Hospital Admin Dark Mode -> Analytics + 8-Stage Workflow
      await page.getByRole('button', { name: /Sign Out/i }).click();
      await page.getByRole('button', { name: /Toggle dark mode/i }).click();
      await page.getByRole('button', { name: /Vikram Joshi/i }).click();
      await page.waitForSelector('text=Hospital Patient Recovery Analytics');
      await page.waitForSelector('text=8-Stage Hospital Discharge Progress');
      await checkNoHorizontalOverflow(page, 'upgrade-admin-dark');
      await snap('upgrade-admin-dark-analytics');

      // Approve Stage 2 (Admin Verifies) & Stage 3 (Billing Clearance) in 8-stage workflow
      await page.getByRole('button', { name: /Approve \(Hospital Admin\)/i }).first().click();
      await page.locator('.stage-card.done:has-text("2. Admin Verifies")').first().waitFor({ state: 'visible' });
      await page.getByRole('button', { name: /Approve \(Hospital Admin\)/i }).first().click();
      await page.locator('.stage-card.done:has-text("3. Billing Clearance")').first().waitFor({ state: 'visible' });
      await snap('upgrade-workflow-progressed');

      // Check Medical Records & Care Activity tab
      await page.getByRole('button', { name: /Health Records & Activity/i }).click();
      await page.waitForSelector('text=Hospital Care System Status');
      await page.getByRole('button', { name: /Run Health Check/i }).click();
      await page.waitForSelector('text=Live system check passed');
      await page.getByRole('button', { name: /Document Processing Service/i }).click();
      await page.waitForSelector('text=Documents Processed');
      await page.getByRole('button', { name: /Generate Medical Record Bundle/i }).click();
      await page.waitForSelector('text=standardized patient record entries prepared');
      await snap('upgrade-fhir-monitoring');

      // 4. Verify Doctor & Caregiver roles on upgraded UI
      await page.getByRole('button', { name: /Sign Out/i }).click();
      await page.getByRole('button', { name: /Priya Kulkarni/i }).click();
      await page.waitForSelector('h1:has-text("प्रिया कुलकर्णी")');
      await page.getByRole('button', { name: 'English' }).click();
      await page.waitForSelector('h1:has-text("Priya Kulkarni")');
      await page.waitForSelector('text=Family Caregiver Live Adherence & Alerts');
      await checkNoHorizontalOverflow(page, 'upgrade-caregiver');
      await snap('upgrade-caregiver-view');

      await page.getByRole('button', { name: /Sign Out/i }).click();
      await page.getByRole('button', { name: /Dr\. Anjali Deshmukh/i }).click();
      await page.waitForSelector('h1:has-text("Anjali Deshmukh")');
      await page.getByRole('button', { name: 'English' }).click();
      await page.waitForSelector('text=Discharged Patients');
      await checkNoHorizontalOverflow(page, 'upgrade-doctor');
      await snap('upgrade-doctor-view');

      // 5. Verify Hindi full UI + doctor translation & interactive Voice Assistant
      await page.getByRole('button', { name: 'हिंदी' }).click();
      await page.waitForSelector('h1:has-text("डॉ. अंजलि देशमुख")');
      await page.waitForSelector('text=रमेश कुलकर्णी');
      await checkNoHorizontalOverflow(page, 'upgrade-doctor-hindi');
      await snap('upgrade-doctor-hindi');

      await page.getByRole('button', { name: /Voice navigation/i }).click();
      await page.waitForSelector('text=स्वस्थसेतु AI आवाज़ सहायक');
      await snap('upgrade-voice-assistant');
      await page.getByRole('button', { name: 'Close modal' }).click();
      await page.getByRole('button', { name: 'English' }).click();

      // Mobile responsive check on Doctor Dark mode
      await page.setViewportSize({ width: 390, height: 844 });
      await checkNoHorizontalOverflow(page, 'upgrade-mobile-dark');
      await snap('upgrade-mobile-dark');
    }

    if (errors.length > 0) {
      throw new Error(`Console/page errors detected: ${errors.join(' | ')}`);
    }
    console.log(`Milestone ${milestone} browser verification passed cleanly.`);
  } finally {
    if (browser) await browser.close();
    backend.kill();
    frontend.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
