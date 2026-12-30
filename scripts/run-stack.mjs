// Runs the backend alongside a frontend command and stops both when either exits.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error('Usage: node scripts/run-stack.mjs <command> [...args]');
  process.exit(1);
}

await import('./env-setup.mjs');

const children = [
  spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] }),
  spawn(command, args, { cwd: root, stdio: 'inherit' }),
];

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  setTimeout(() => process.exit(code), 5000).unref();
}

for (const child of children) {
  child.on('error', (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on('exit', (code) => stop(code ?? 1));
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
