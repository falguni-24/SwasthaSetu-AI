import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';
const outFile = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(ROOT, 'lighthouse-mobile.json');

async function waitForUrl(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function runCmd(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env,
      shell: isWin,
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => {
      out += d.toString();
    });
    child.stderr.on('data', (d) => {
      err += d.toString();
    });
    child.on('exit', (code) => {
      if (code === 0) resolve({ out, err });
      else reject(new Error(`Command failed (${code}): ${err || out}`));
    });
  });
}

async function main() {
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const preview = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', '5173'],
    {
      cwd: path.join(ROOT, 'frontend'),
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, VITE_DEMO_MODE: 'true' },
    }
  );

  try {
    await waitForUrl('http://127.0.0.1:5173/');
    const chromePath = chromium.executablePath();
    await runCmd(
      npxCmd,
      [
        '--yes',
        'lighthouse',
        'http://127.0.0.1:5173/',
        '--output=json',
        `--output-path=${outFile}`,
        '--only-categories=performance,accessibility,best-practices,seo',
        '--chrome-flags=--headless=new --no-sandbox --disable-gpu',
        '--quiet',
      ],
      { ...process.env, CHROME_PATH: chromePath }
    );

    const report = JSON.parse(fs.readFileSync(outFile, 'utf8'));
    const pct = (cat) => Math.round((report.categories?.[cat]?.score ?? 0) * 100);
    console.log(
      JSON.stringify(
        {
          performance: pct('performance'),
          accessibility: pct('accessibility'),
          bestPractices: pct('best-practices'),
          seo: pct('seo'),
          fcp: report.audits?.['first-contentful-paint']?.displayValue,
          lcp: report.audits?.['largest-contentful-paint']?.displayValue,
          tbt: report.audits?.['total-blocking-time']?.displayValue,
          cls: report.audits?.['cumulative-layout-shift']?.displayValue,
          speedIndex: report.audits?.['speed-index']?.displayValue,
        },
        null,
        2
      )
    );
  } finally {
    preview.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

