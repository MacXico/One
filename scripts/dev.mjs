import { spawn } from 'node:child_process';

function run(name, args, color) {
  const child = spawn('npm', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '1' }
  });
  const prefix = `\x1b[${color}m[${name}]\x1b[0m `;
  child.stdout.on('data', (chunk) => {
    for (const line of String(chunk).split(/\r?\n/)) {
      if (line.length > 0) process.stdout.write(`${prefix}${line}\n`);
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of String(chunk).split(/\r?\n/)) {
      if (line.length > 0) process.stderr.write(`${prefix}${line}\n`);
    }
  });
  return child;
}

const server = run('server', ['run', 'dev', '-w', '@pitchcraft/server'], '36');
const web = run('web', ['run', 'dev', '-w', '@pitchcraft/web'], '32');

function shutdown() {
  server.kill('SIGTERM');
  web.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[server] exited with code ${code}`);
    shutdown();
  }
});
web.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[web] exited with code ${code}`);
    shutdown();
  }
});
