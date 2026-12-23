import { spawnSync } from 'node:child_process';
import readline from 'node:readline/promises';

const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

async function main() {
  if (!process.argv.includes('--yes')) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const answer = await rl.question(
      'This will permanently destroy DischargeSathiStack (S3 buckets, DynamoDB table, Cognito pool, API, Amplify app). Type "destroy" to confirm: '
    );
    rl.close();
    if (answer.trim().toLowerCase() !== 'destroy') {
      console.log('Destroy cancelled.');
      process.exit(0);
    }
  }

  const res = spawnSync(npxCmd, ['--workspace=infra', 'cdk', 'destroy', '--force'], {
    stdio: 'inherit',
    shell: isWin,
  });
  process.exit(res.status ?? 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

