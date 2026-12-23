import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const backend = spawn(npmCmd, ['--workspace=backend', 'run', 'local'], {
  stdio: 'inherit',
  shell: isWin,
  env: { ...process.env, LOCAL_DEMO_MODE: 'true' },
});

const frontend = spawn(npmCmd, ['--workspace=frontend', 'run', 'dev'], {
  stdio: 'inherit',
  shell: isWin,
  env: { ...process.env, VITE_DEMO_MODE: 'true', VITE_API_BASE_URL: 'http://127.0.0.1:3001' },
});

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

