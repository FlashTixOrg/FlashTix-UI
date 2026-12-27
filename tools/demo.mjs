// Starts the MOCK backend and the app configured for it: npm run start:demo
import { spawn } from 'node:child_process';

const run = (args, env) =>
  spawn(process.execPath, args, { stdio: 'inherit', env: { ...process.env, ...env } });

const children = [
  run(['tools/demo-backend.mjs']),
  run(['node_modules/@angular/cli/bin/ng.js', 'serve', '--configuration', 'demo'], {
    GATEWAY_URL: 'http://localhost:8090',
  }),
];
const stop = () => children.forEach((child) => child.kill());
children.forEach((child) => child.on('exit', stop));
process.on('SIGINT', stop);
