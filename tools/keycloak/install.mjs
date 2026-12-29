// Sets up the local Keycloak container for FlashTix. Safe to run again.
//   node tools/keycloak/install.mjs
// Creates the realm if it is missing, installs the login theme and opens customer sign-up.
// The theme lives inside the container: run this again if the container is recreated.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const HERE = import.meta.dirname;
const ROOT = resolve(HERE, '../..');
const CONTAINER = process.env.KEYCLOAK_CONTAINER ?? 'flashtix-keycloak';
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' });
const kcadm = (...args) => docker('exec', CONTAINER, '/opt/keycloak/bin/kcadm.sh', ...args).trim();

// ---- Theme: the app's tokens, font and icon are copied so that both stay identical ----
const build = join(ROOT, '.backend/keycloak-theme');
const resources = join(build, 'login/resources');
rmSync(build, { recursive: true, force: true });
cpSync(join(HERE, 'theme'), build, { recursive: true });
for (const dir of ['fonts', 'img']) mkdirSync(join(resources, dir), { recursive: true });
cpSync(join(ROOT, 'src/styles/design-tokens.css'), join(resources, 'css/tokens.css'));
cpSync(join(ROOT, 'public/favicon.svg'), join(resources, 'img/favicon.svg'));
cpSync(join(ROOT, 'public/photos/rabat-concert.webp'), join(resources, 'img/concert.webp'));
cpSync(
  join(ROOT, 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'),
  join(resources, 'fonts/archivo.woff2'),
);
docker('cp', `${build}/.`, `${CONTAINER}:/opt/keycloak/themes/flashtix`);

// ---- Realm ----
const { KEYCLOAK_ADMIN: user = 'admin', KEYCLOAK_ADMIN_PASSWORD: password = 'admin' } = process.env;
kcadm(
  'config',
  'credentials',
  '--server',
  'http://localhost:8080',
  '--realm',
  'master',
  '--user',
  user,
  '--password',
  password,
);
const realms = JSON.parse(kcadm('get', 'realms', '--fields', 'realm'));
if (!realms.some(({ realm }) => realm === 'flashtix')) {
  docker('cp', join(HERE, 'flashtix-realm.json'), `${CONTAINER}:/tmp/flashtix-realm.json`);
  kcadm('create', 'realms', '-f', '/tmp/flashtix-realm.json');
  console.log('realm created');
}
// Set after the import: the password rule would reject the short passwords of the test users.
kcadm(
  'update',
  'realms/flashtix',
  '-s',
  'displayName=FlashTix',
  '-s',
  'loginTheme=flashtix',
  '-s',
  'registrationAllowed=true',
  '-s',
  'registrationEmailAsUsername=true',
  '-s',
  'passwordPolicy=length(8)',
);
// New accounts are customers. Organizer and admin roles are only given by an administrator.
kcadm('add-roles', '-r', 'flashtix', '--rname', 'default-roles-flashtix', '--rolename', 'CLIENT');
const [client] = JSON.parse(
  kcadm('get', 'clients', '-r', 'flashtix', '-q', 'clientId=flashtix-frontend', '--fields', 'id'),
);
kcadm('update', `clients/${client.id}`, '-r', 'flashtix', '-s', 'baseUrl=http://localhost:4200/');
// Send the requested account type to the UI for onboarding. Realm roles govern authorization.
const mapperPath = `clients/${client.id}/protocol-mappers/models`;
const mapperName = 'FlashTix requested account type';
const existing = JSON.parse(kcadm('get', mapperPath, '-r', 'flashtix')).find(
  ({ name }) => name === mapperName,
);
const fields = [
  '-r',
  'flashtix',
  '-s',
  `name=${mapperName}`,
  '-s',
  'protocol=openid-connect',
  '-s',
  'protocolMapper=oidc-usermodel-attribute-mapper',
  '-s',
  'config."user.attribute"=flashtixAccountType',
  '-s',
  'config."claim.name"=flashtix_account_type',
  '-s',
  'config."jsonType.label"=String',
  '-s',
  'config."access.token.claim"=true',
];
if (existing) kcadm('update', `${mapperPath}/${existing.id}`, ...fields);
else kcadm('create', mapperPath, ...fields);

console.log('FlashTix login theme installed');
