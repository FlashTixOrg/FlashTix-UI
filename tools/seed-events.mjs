// Puts the events of tools/events.mjs into the real catalogue, through the gateway:
// organizer1 creates and submits them, admin1 approves. Titles that already exist are skipped.
// It signs in with the test users of tools/keycloak/flashtix-realm.json. Local use only.
import { EVENTS } from './events.mjs';

const API = process.env.GATEWAY_URL ?? 'http://localhost:8080';
const KEYCLOAK = process.env.KEYCLOAK_URL ?? 'http://localhost:8180';

const token = async (user) => {
  const response = await fetch(`${KEYCLOAK}/realms/flashtix/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'flashtix-frontend',
      username: user,
      password: user,
    }),
  });
  if (!response.ok) throw new Error(`Keycloak refused ${user}: ${await response.text()}`);
  return (await response.json()).access_token;
};
const call = async (bearer, method, path, body) => {
  const response = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
};
/** Must match backendUtcOffset in environment.development.ts. Java and Node may disagree on Morocco. */
const BACKEND_OFFSET_HOURS = 1;
const pad = (n) => String(n).padStart(2, '0');
/** Local date and time without a zone, as the backend expects. */
const local = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

const organizer = await token('organizer1');
const admin = await token('admin1');
const account = await call(organizer, 'PUT', '/api/organizers/me', { companyName: 'Atelier Démo' });
if (account.status !== 'VALIDE') await call(admin, 'POST', `/api/organizers/${account.id}/approve`);

const existing = new Set((await call(organizer, 'GET', '/api/events/mine')).map((e) => e.title));
for (const e of EVENTS) {
  if (existing.has(e.title)) {
    console.log(`exists    ${e.title}`);
    continue;
  }
  const date = new Date(Date.now() + e.days * 86_400_000);
  date.setHours(e.hour, 0, 0, 0);
  const { id } = await call(organizer, 'POST', '/api/events', {
    title: e.title,
    description:
      'An invented event for the FlashTix prototype.\nDoors open one hour before the start.',
    category: e.category,
    city: e.city,
    venue: e.venue,
    eventDate: local(date),
    salesOpenAt: new Date(Date.now() + ((e.opensIn ?? -1) + BACKEND_OFFSET_HOURS) * 3_600_000)
      .toISOString()
      .slice(0, 19),
    flashSale: e.flashSale ?? false,
    ticketCategories: e.tiers.map(({ code, name, price, capacity }) => ({
      code,
      name,
      price,
      capacity,
    })),
  });
  await call(organizer, 'POST', `/api/events/${id}/submit`);
  await call(admin, 'POST', `/api/events/${id}/approve`);
  console.log(`published ${e.title}`);
}
