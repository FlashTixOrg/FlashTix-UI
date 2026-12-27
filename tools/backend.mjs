// Runs the real FlashTix backend on this PC with small memory limits.
//   node tools/backend.mjs start [--build]   containers, then the nine services
//   node tools/backend.mjs stop              only the services this script started
// Needs Docker, Maven and a JDK 17+ (JAVA_HOME). BACKEND_DIR overrides ../FlashTix/Backend.
import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const BACKEND = resolve(process.env.BACKEND_DIR ?? join(ROOT, '../FlashTix/Backend'));
const RUN = join(ROOT, '.backend');
const PIDS = join(RUN, 'pids.json');
const CONTAINERS =
  'postgres-catalog postgres-booking postgres-inventory postgres-payment flashtix-redis kafka flashtix-keycloak flashtix-mailpit';
/** Started group by group: each group must answer before the next one begins. */
const GROUPS = [
  [['config-server', 8888, 'config.ConfigServer']],
  [['eureka-server', 8761, 'eureka.EurekaServer']],
  [
    ['services/catalog-service', 8081, 'catalog.CatalogService'],
    ['services/inventory-service', 8083, 'inventory.InventoryService'],
  ],
  [
    ['services/booking-service', 8082, 'booking.BookingService'],
    ['services/payment-service', 8085, 'payment.PaymentService'],
  ],
  [
    ['services/waiting-room-service', 8087, 'waitingroom.WaitingRoomService'],
    ['services/notification-service', 8086, 'notification.NotificationService'],
  ],
  [['api-gateway', 8080, 'gateway.ApiGateway']],
];
const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin/java') : 'java';
const run = (cmd, cwd = BACKEND) => execSync(cmd, { cwd, stdio: 'inherit' });
const answers = (port) =>
  fetch(`http://localhost:${port}/`).then(
    () => true,
    () => false,
  );

async function start() {
  mkdirSync(RUN, { recursive: true });
  run(`docker start ${CONTAINERS}`);
  if (process.argv.includes('--build') || !existsSync(join(BACKEND, 'api-gateway/target/cp.txt'))) {
    run(
      'mvn -q -DskipTests package org.apache.maven.plugins:maven-dependency-plugin:3.6.1:build-classpath -Dmdep.outputFile=target/cp.txt',
    );
  }
  const pids = existsSync(PIDS) ? JSON.parse(readFileSync(PIDS, 'utf8')) : {};
  for (const group of GROUPS) {
    const waiting = [];
    for (const [dir, port, main] of group) {
      const name = dir.split('/').pop();
      if (await answers(port)) {
        console.log(`${name} already answers on ${port}`);
        continue;
      }
      const cwd = join(BACKEND, dir);
      const cp = ['target/classes', readFileSync(join(cwd, 'target/cp.txt'), 'utf8').trim()];
      const args = `-Xmx128m -Xss512k -XX:MaxMetaspaceSize=160m -XX:ReservedCodeCacheSize=48m
-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Dspring.jpa.show-sql=false
-cp "${cp.join(delimiter).replaceAll('\\', '/')}"
ma.flashtix.${main}Application`;
      writeFileSync(join(RUN, `${name}.args`), args);
      const log = openSync(join(RUN, `${name}.log`), 'w');
      const child = spawn(java, [`@${join(RUN, `${name}.args`)}`], {
        cwd,
        detached: true,
        windowsHide: true,
        stdio: ['ignore', log, log],
      });
      child.unref();
      pids[name] = child.pid;
      writeFileSync(PIDS, JSON.stringify(pids, null, 2));
      waiting.push({ name, port, child, since: Date.now() });
    }
    await Promise.all(
      waiting.map(async ({ name, port, child, since }) => {
        while (!(await answers(port))) {
          if (child.exitCode !== null || Date.now() - since > 240_000) {
            throw new Error(`${name} did not start, see .backend/${name}.log`);
          }
          await new Promise((r) => setTimeout(r, 500));
        }
        console.log(`${name} up on ${port} after ${Math.round((Date.now() - since) / 1000)} s`);
      }),
    );
  }
}

function stop() {
  if (!existsSync(PIDS)) return;
  for (const [name, pid] of Object.entries(JSON.parse(readFileSync(PIDS, 'utf8')))) {
    try {
      // A process id can be reused, so check that it is still a java process.
      const line =
        process.platform === 'win32'
          ? execSync(`tasklist /FI "PID eq ${pid}" /NH`).toString()
          : execSync(`ps -p ${pid} -o comm=`).toString();
      if (/java/.test(line)) process.kill(pid);
      console.log(`${name} stopped`);
    } catch {
      console.log(`${name} was not running`);
    }
  }
  rmSync(PIDS);
}

if (process.argv[2] === 'stop') stop();
else await start();
