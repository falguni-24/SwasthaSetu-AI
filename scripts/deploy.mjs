import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';

const ROOT = process.cwd();
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: isWin,
    cwd: ROOT,
    ...opts,
  });
  if (res.status !== 0) {
    throw new Error(`Command failed: ${cmd} ${args.join(' ')}`);
  }
}

async function confirmProceed() {
  if (process.argv.includes('--yes')) return true;
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await rl.question(
    'Deploying creates AWS resources (KMS CMK ~$1/mo, Cognito, S3, DynamoDB, API GW, Step Functions, Amplify). Continue? (yes/no): '
  );
  rl.close();
  return answer.trim().toLowerCase() === 'yes';
}

async function main() {
  const ok = await confirmProceed();
  if (!ok) {
    console.log('Deployment cancelled.');
    process.exit(0);
  }

  // Verify AWS CLI credentials
  execFileSync('aws', ['sts', 'get-caller-identity'], { stdio: 'inherit', shell: isWin });

  // 1. Deploy CDK stack
  const outputsPath = path.join(ROOT, 'infra', 'cdk-outputs.json');
  run(npxCmd, [
    '--workspace=infra',
    'cdk',
    'deploy',
    '--require-approval',
    'broadening',
    '--outputs-file',
    outputsPath,
  ]);

  const rawOutputs = JSON.parse(fs.readFileSync(outputsPath, 'utf8'));
  const stackOutputs = rawOutputs.DischargeSathiStack ?? Object.values(rawOutputs)[0] ?? {};

  // 2. Write frontend production environment from CDK outputs
  const envFile = path.join(ROOT, 'frontend', '.env.production.local');
  const region = process.env.AWS_REGION ?? 'us-east-1';
  fs.writeFileSync(
    envFile,
    [
      `VITE_API_BASE_URL=${stackOutputs.ApiEndpoint ?? ''}`,
      `VITE_COGNITO_USER_POOL_ID=${stackOutputs.UserPoolId ?? ''}`,
      `VITE_COGNITO_CLIENT_ID=${stackOutputs.UserPoolClientId ?? ''}`,
      `VITE_AWS_REGION=${region}`,
      `VITE_DEMO_MODE=false`,
    ].join('\n'),
    'utf8'
  );

  // 3. Build frontend SPA
  run(npmCmd, ['--workspace=frontend', 'run', 'build']);

  // 4. Zip frontend/dist and publish manual deployment to AWS Amplify Hosting
  const distDir = path.join(ROOT, 'frontend', 'dist');
  const zipPath = path.join(ROOT, 'frontend.zip');
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

  if (isWin) {
    execFileSync('powershell', [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path "${distDir}\\*" -DestinationPath "${zipPath}" -Force`,
    ]);
  } else {
    execFileSync('zip', ['-r', zipPath, '.'], { cwd: distDir });
  }

  const appId = stackOutputs.AmplifyAppId;
  if (!appId) {
    throw new Error('AmplifyAppId output missing from CDK stack outputs');
  }

  const createOut = execFileSync(
    'aws',
    ['amplify', 'create-deployment', '--app-id', appId, '--branch-name', 'main', '--output', 'json'],
    { encoding: 'utf8', shell: isWin }
  );
  const { jobId, zipUploadUrl } = JSON.parse(createOut);

  const zipBytes = fs.readFileSync(zipPath);
  const uploadRes = await fetch(zipUploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/zip' },
    body: zipBytes,
  });
  if (!uploadRes.ok) {
    throw new Error(`Failed uploading Amplify artifact zip (${uploadRes.status})`);
  }

  run('aws', ['amplify', 'start-deployment', '--app-id', appId, '--branch-name', 'main', '--job-id', jobId]);
  console.log(`\nDeployment triggered! Amplify URL: ${stackOutputs.AmplifyUrl ?? ''}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

