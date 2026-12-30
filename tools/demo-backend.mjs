/**
 * MOCK backend for demos and screenshots. It stands in for the API gateway and for Keycloak, with
 * made-up events, and applies the rules listed in docs/api-map.md. Everything is in memory.
 * It accepts anyone and signs nothing: never use it for anything else.
 *
 *   POST /demo/bookings/{id}?payment=refused|down   result of the next payment for this booking
 *   POST /demo/bookings/{id}?left=40                seconds left on this hold
 */
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { EVENTS } from './events.mjs';

const PORT = Number(process.env.DEMO_PORT ?? 8090);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const HOLD = 300_000;
const now = Date.now;

// ---- Data ----

/** Shows start at a local hour. Everything else is in UTC, like a server at +00:00. */
const localTime = (ms) =>
  new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
const serverTime = (ms) => new Date(ms).toISOString().slice(0, 23);
const evening = (days, hour) => new Date(now() + days * DAY).setHours(hour, 0, 0, 0);

const events = EVENTS.map((e, i) => ({
  id: i + 1,
  title: e.title,
  category: e.category,
  city: e.city,
  venue: e.venue,
  eventDate: localTime(evening(e.days, e.hour)),
  salesOpenAt: serverTime(now() + (e.opensIn ?? -24) * HOUR),
  flashSale: e.flashSale ?? false,
  status: e.demoStatus ?? (e.opensIn ? 'PUBLIE' : 'VENTES_OUVERTES'),
  reason: null,
  description: 'A made-up event for the FlashTix demo.\nDoors open one hour before the start.',
  ticketCategories: e.tiers.map(({ demoLeft, ...t }) => ({ ...t, available: demoLeft })),
}));

events.forEach((e) => (e.organizerId = 'organizer1'));

/** Requests for the administrator space. */
const organizers = [
  {
    id: 'organizer1',
    companyName: 'Atelier Démo',
    email: 'organizer1@example.com',
    status: 'VALIDE',
    reason: null,
  },
  {
    id: 'organizer2',
    companyName: 'Atlas Events',
    email: 'atlas@example.com',
    status: 'EN_ATTENTE',
    reason: null,
  },
  {
    id: 'organizer3',
    companyName: 'Rif Productions',
    email: 'rif@example.com',
    status: 'EN_ATTENTE',
    reason: null,
  },
  {
    id: 'organizer4',
    companyName: 'Sahara Live',
    email: 'sahara@example.com',
    status: 'REFUSE',
    reason: 'Nom de société introuvable au registre.',
  },
];
const submitted = (title, category, city, venue, days, tiers, flashSale = false) =>
  events.push({
    id: events.length + 1,
    organizerId: 'organizer1',
    title,
    category,
    city,
    venue,
    eventDate: localTime(evening(days, 20)),
    salesOpenAt: serverTime(now() + 3 * DAY),
    flashSale,
    status: 'EN_ATTENTE',
    reason: null,
    description: 'A made-up event waiting for an administrator.',
    ticketCategories: tiers.map(([code, name, price, capacity]) => ({
      code,
      name,
      price,
      capacity,
      available: null,
    })),
  });
submitted(
  'Nuit andalouse',
  'CONCERT',
  'Fès',
  'Bab Boujloud',
  28,
  [
    ['STD', 'Standard', 180, 350],
    ['VIP', 'VIP', 450, 40],
  ],
  true,
);
submitted('Théâtre des Oudayas', 'THEATRE', 'Rabat', 'Kasbah des Oudayas', 36, [
  ['STD', 'Standard', 90, 220],
]);

/** Made-up confirmed sales of the last 30 days, added to the real bookings of this session. */
const pastSales = events.slice(0, 9).map((e, i) => {
  const t = e.ticketCategories[0];
  const daily = Array.from({ length: 30 }, (_, d) => ({
    day: serverTime(now() - d * DAY).slice(0, 10),
    ticketsSold: (d * (i + 3) + i * 5) % 9,
  }));
  const ticketsSold = daily.reduce((sum, d) => sum + d.ticketsSold, 0);
  return {
    eventId: e.id,
    daily,
    ticketsSold,
    reservations: Math.ceil(ticketsSold / 2),
    revenue: ticketsSold * t.price,
  };
});

const bookings = [];
const queues = new Map(); // "event:client" -> { joined, token, expires }
let nextBooking = 101;
const nextPayment = new Map(); // booking id -> 'refused' | 'down'

const past = (client, e, quantity, status, more = {}) => {
  const t = e.ticketCategories[0];
  bookings.push({
    id: nextBooking++,
    client,
    eventId: e.id,
    eventTitle: e.title,
    eventDate: e.eventDate,
    eventCity: e.city,
    category: t.code,
    categoryName: t.name,
    quantity,
    seats: [],
    totalAmount: t.price * quantity,
    status,
    refund: null,
    created: now() - 2 * DAY,
    expires: now() - 2 * DAY + HOLD,
    ...more,
  });
};
past('client1', events[6], 2, 'EXPIRED');
past('client1', events[12], 1, 'CANCELLED', { refund: 'DONE' });
past('client1', events[3], 2, 'CONFIRMED');

// ---- Rules ----

class Refusal extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
  }
}
const refuse = (status, detail) => {
  throw new Refusal(status, detail);
};
const VISIBLE = ['PUBLIE', 'VENTES_OUVERTES', 'COMPLET'];
const tierOf = (b) =>
  events.find((e) => e.id === b.eventId).ticketCategories.find((t) => t.code === b.category);

/** Does what the scheduled jobs and Kafka do in the real backend. */
function settle() {
  for (const e of events) {
    if (e.status === 'PUBLIE' && Date.parse(`${e.salesOpenAt}Z`) <= now()) {
      e.status = 'VENTES_OUVERTES';
    }
  }
  for (const b of bookings.filter((x) => x.status === 'PENDING')) {
    if (b.outcome && now() > b.settleAt) {
      b.status = b.outcome === 'ACCEPTED' ? 'CONFIRMED' : 'CANCELLED';
    } else if (!b.outcome && b.expires + 4_000 < now()) {
      b.status = b.key ? 'CANCELLED' : 'EXPIRED';
    }
    if (b.status === 'CANCELLED' || b.status === 'EXPIRED') {
      tierOf(b).available += b.quantity;
    }
  }
}
setInterval(settle, 1_000);

const view = ({ client: _c, created, expires, key: _k, outcome: _o, settleAt: _s, ...b }) => ({
  ...b,
  ticketUsable: b.status === 'CONFIRMED',
  createdAt: serverTime(created),
  expiresAt: serverTime(expires),
});

function detail(e) {
  const prices = e.ticketCategories.map((t) => t.price);
  return {
    ...e,
    capacity: e.ticketCategories.reduce((sum, t) => sum + t.capacity, 0),
    price: prices.every((p) => p === prices[0]) ? prices[0] : null,
  };
}

function publicDetail(e) {
  const { organizerId: _o, ...shown } = detail(e);
  return shown;
}

function search(q) {
  const has = (e, test) => e.ticketCategories.some((t) => test(t.price));
  const found = events
    .filter((e) => VISIBLE.includes(e.status))
    .filter((e) => !q.get('city') || e.city.toLowerCase() === q.get('city').trim().toLowerCase())
    .filter((e) => !q.get('category') || e.category === q.get('category'))
    .filter((e) => !q.get('from') || e.eventDate.slice(0, 10) >= q.get('from'))
    .filter((e) => !q.get('to') || e.eventDate.slice(0, 10) <= q.get('to'))
    .filter((e) => !q.get('minPrice') || has(e, (p) => p >= Number(q.get('minPrice'))))
    .filter((e) => !q.get('maxPrice') || has(e, (p) => p <= Number(q.get('maxPrice'))))
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  const page = Math.max(0, Number(q.get('page') ?? 0));
  return {
    events: found
      .slice(page * 12, page * 12 + 12)
      .map(({ ticketCategories, description: _d, reason: _r, organizerId: _o, ...e }) => ({
        ...e,
        minPrice: Math.min(...ticketCategories.map((t) => t.price)),
      })),
    page,
    totalPages: Math.ceil(found.length / 12),
    totalEvents: found.length,
  };
}

function queueStatus(eventId, client) {
  const q = queues.get(`${eventId}:${client}`);
  if (!q || (q.expires && q.expires < now())) {
    return { eventId, state: 'NOT_IN_QUEUE' };
  }
  const waited = now() - q.joined;
  if (waited > 9_000) {
    q.token ??= randomUUID();
    q.expires ??= now() + 600_000;
    return {
      eventId,
      state: 'ADMITTED',
      entryToken: q.token,
      tokenExpiresAt: new Date(q.expires).toISOString(),
    };
  }
  return {
    eventId,
    state: 'WAITING',
    position: 130 - Math.floor(waited / 3_000) * 50,
    estimatedWaitSeconds: Math.ceil((9_000 - waited) / 3_000) * 6,
  };
}

function create(client, request) {
  const e =
    events.find((x) => x.id === request.eventId) ??
    refuse(503, 'Événement introuvable ou catalogue indisponible');
  const t =
    e.ticketCategories.find(
      (x) => x.code === (request.category ?? (e.ticketCategories.length === 1 ? x.code : null)),
    ) ??
    refuse(
      400,
      request.category ? 'Catégorie de billets inconnue' : 'Choisissez une catégorie de billets',
    );
  if (!['VENTES_OUVERTES', 'COMPLET'].includes(e.status))
    refuse(409, 'Les ventes ne sont pas ouvertes');
  if (e.flashSale) {
    const q = queues.get(`${e.id}:${client}`);
    if (!q?.token || q.token !== request.entryToken || q.expires < now())
      refuse(403, "Jeton d'entrée invalide ou expiré");
  }
  if (!(request.quantity >= 1 && request.quantity <= 4))
    refuse(400, 'Le nombre de billets doit être compris entre 1 et 4');
  const held = bookings
    .filter(
      (b) =>
        b.client === client && b.eventId === e.id && ['PENDING', 'CONFIRMED'].includes(b.status),
    )
    .reduce((sum, b) => sum + b.quantity, 0);
  if (held + request.quantity > 4) refuse(409, 'Maximum 4 billets par client et par événement');
  if (t.available < request.quantity) refuse(409, 'Place déjà prise, choisissez-en une autre');
  t.available -= request.quantity;
  const created = now();
  const booking = {
    id: nextBooking++,
    client,
    eventId: e.id,
    eventTitle: e.title,
    eventDate: e.eventDate,
    eventCity: e.city,
    category: t.code,
    categoryName: t.name,
    quantity: request.quantity,
    seats: [],
    totalAmount: t.price * request.quantity,
    status: 'PENDING',
    refund: null,
    created,
    expires: created + HOLD,
  };
  bookings.unshift(booking);
  return booking;
}

function pay(b, key) {
  if (!key || key.length > 100) refuse(400, "Clé d'idempotence invalide");
  if (bookings.some((x) => x !== b && x.key === key))
    refuse(409, "Clé d'idempotence déjà utilisée pour une autre commande");
  if (!b.outcome) {
    if (b.status !== 'PENDING' || now() + 30_000 > b.expires)
      refuse(409, 'Commande expirée ou non payable, réservez à nouveau');
    b.key ??= key;
    const result = nextPayment.get(b.id);
    nextPayment.delete(b.id);
    if (result === 'down') refuse(503, 'Paiement indisponible, réessayez');
    b.outcome = result === 'refused' ? 'REFUSED' : 'ACCEPTED';
    b.settleAt = now() + 3_000;
  }
  return { bookingId: b.id, payment: b.outcome, amount: b.totalAmount };
}

// ---- Fake Keycloak ----

const USERS = {
  client1: ['Client One', 'CLIENT'],
  organizer1: ['Organizer One', 'ORGANIZER'],
  admin1: ['Admin One', 'ADMIN'],
};
const codes = new Map();
const refreshes = new Map();
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'none', typ: 'JWT' })}.${b64(claims)}.demo`;

function tokens(user, clientId, nonce) {
  const iat = Math.floor(now() / 1000);
  const claims = {
    iss: `http://localhost:${PORT}/realms/flashtix`,
    sub: user,
    azp: clientId,
    iat,
    exp: iat + 300,
    nonce,
    sid: 'demo',
    preferred_username: user,
    name: USERS[user][0],
    email: `${user}@example.com`,
    realm_access: { roles: [USERS[user][1]] },
  };
  const refresh_token = jwt({ ...claims, exp: iat + 1800, jti: randomUUID() });
  refreshes.set(refresh_token, [user, clientId, nonce]);
  return {
    access_token: jwt(claims),
    id_token: jwt({ ...claims, aud: clientId }),
    refresh_token,
    expires_in: 300,
    refresh_expires_in: 1800,
    token_type: 'Bearer',
  };
}

function keycloak(request, response, url, body) {
  const step = url.pathname.split('/realms/flashtix')[1];
  const cookie = /demo_user=(\w+)/.exec(request.headers.cookie ?? '')?.[1];
  const q = url.searchParams;
  const html = (text) =>
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(text);
  const back = (target, params, cookieHeader) => {
    if (!/^http:\/\/localhost:\d+\//.test(target ?? ''))
      return response.writeHead(400).end('Bad redirect_uri');
    const headers = { Location: `${target}${params ? `#${new URLSearchParams(params)}` : ''}` };
    if (cookieHeader) headers['Set-Cookie'] = `${cookieHeader}; Path=/; HttpOnly; SameSite=Lax`;
    response.writeHead(302, headers).end();
  };
  switch (step) {
    case '/.well-known/openid-configuration':
      return json(response, 200, { issuer: `http://localhost:${PORT}/realms/flashtix` });
    case '/protocol/openid-connect/3p-cookies/step1.html':
      return html('<script>parent.postMessage("supported", "*")</script>');
    case '/protocol/openid-connect/registrations': // no sign-up in the mock: pick a test user
    case '/protocol/openid-connect/auth': {
      const user = q.get('demo_user') ?? cookie;
      if (USERS[user]) {
        const code = randomUUID();
        codes.set(code, { user, nonce: q.get('nonce'), challenge: q.get('code_challenge') });
        return back(
          q.get('redirect_uri'),
          { state: q.get('state'), session_state: 'demo', code },
          `demo_user=${user}`,
        );
      }
      if (q.get('prompt') === 'none') {
        return back(q.get('redirect_uri'), { error: 'login_required', state: q.get('state') });
      }
      const link = (name) => {
        const next = new URLSearchParams(q);
        next.set('demo_user', name);
        return `<p><a href="?${next.toString().replace(/&/g, '&amp;')}">Continue as ${name}</a></p>`;
      };
      return html(
        `<!doctype html><html lang="en"><title>Demo sign-in</title><body style="font:1.25rem system-ui;margin:3rem">
        <h1>Demo sign-in</h1><p>This page replaces Keycloak in the demo. No password is needed.</p>${Object.keys(USERS).map(link).join('')}`,
      );
    }
    case '/protocol/openid-connect/token': {
      const form = new URLSearchParams(body);
      const grant = codes.get(form.get('code'));
      codes.delete(form.get('code'));
      const challenge = createHash('sha256')
        .update(form.get('code_verifier') ?? '')
        .digest('base64url');
      if (grant && grant.challenge === challenge) {
        return json(response, 200, tokens(grant.user, form.get('client_id'), grant.nonce));
      }
      const known = refreshes.get(form.get('refresh_token'));
      return known
        ? json(response, 200, tokens(...known))
        : json(response, 400, { error: 'invalid_grant' });
    }
    case '/protocol/openid-connect/logout':
      return back(q.get('post_logout_redirect_uri'), null, 'demo_user=; Max-Age=0');
    default:
      return json(response, 404, {});
  }
}

// ---- HTTP ----

function json(response, status, body) {
  response.writeHead(status, {
    'Content-Type': status < 400 ? 'application/json' : 'application/problem+json',
  });
  response.end(body === undefined ? undefined : JSON.stringify(body));
}

/** Roles as the gateway and the services check them. */
function userOf(request, role) {
  try {
    const claims = JSON.parse(
      Buffer.from(request.headers.authorization.split('.')[1], 'base64url'),
    );
    if (claims.exp * 1000 < now()) refuse(401);
    return claims.realm_access.roles.includes(role) ? claims.sub : refuse(403);
  } catch (error) {
    throw error instanceof Refusal ? error : new Refusal(401);
  }
}

/** Same transitions and refusals as EventService and OrganizerService. */
function admin(request, path, url, body) {
  userOf(request, 'ADMIN');
  const get = request.method === 'GET';
  const reason = () => {
    const text = JSON.parse(body || '{}').reason?.trim();
    return text && text.length <= 255 ? text : refuse(400, 'Données invalides');
  };
  if (get && path === '/api/organizers') {
    const status = url.searchParams.get('status') ?? 'EN_ATTENTE';
    return [200, organizers.filter((o) => o.status === status)];
  }
  if (get && path === '/api/events/pending') {
    return [200, events.filter((e) => e.status === 'EN_ATTENTE').map(publicDetail)];
  }
  if (get && path === '/api/events/admin') {
    const name = (e) => organizers.find((o) => o.id === e.organizerId)?.companyName ?? null;
    return [
      200,
      events
        .filter((e) => e.status !== 'BROUILLON')
        .map((e) => ({ ...publicDetail(e), organizerName: name(e) })),
    ];
  }
  if (get && path === '/api/events/admin/stats') {
    const count = (e, status) => bookings.filter((b) => b.eventId === e.id && b.status === status);
    const sales = events
      .filter((e) => e.status !== 'ANNULE')
      .map((e) => {
        const before = pastSales.find((s) => s.eventId === e.id);
        const paid = count(e, 'CONFIRMED');
        const sum = (field) => paid.reduce((total, b) => total + b[field], 0);
        return {
          eventId: e.id,
          ticketsSold: (before?.ticketsSold ?? 0) + sum('quantity'),
          reservations: (before?.reservations ?? 0) + paid.length,
          revenue: (before?.revenue ?? 0) + sum('totalAmount'),
          categories: [],
          daily: [
            ...(before?.daily ?? []),
            ...paid.map((b) => ({
              day: serverTime(b.created).slice(0, 10),
              ticketsSold: b.quantity,
            })),
          ],
        };
      })
      .filter((s) => s.reservations);
    const expired = events
      .map((e) => ({ eventId: e.id, expired: count(e, 'EXPIRED').length }))
      .filter((e) => e.expired);
    return [200, { sales, expired }];
  }
  let m = request.method === 'POST' && /^\/api\/organizers\/(\w+)\/(approve|reject)$/.exec(path);
  if (m) {
    const o =
      organizers.find((x) => x.id === m[1]) ?? refuse(404, 'Compte organisateur introuvable');
    if (m[2] === 'approve') Object.assign(o, { status: 'VALIDE', reason: null });
    else Object.assign(o, { reason: reason(), status: 'REFUSE' });
    return [200, o];
  }
  m =
    request.method === 'POST' &&
    /^\/api\/events\/(\d+)\/(approve|reject|suspend|resume|cancel)$/.exec(path);
  if (!m) return refuse(404);
  const e = events.find((x) => x.id === Number(m[1])) ?? refuse(404, 'Événement introuvable');
  const move = (from, status, why, refusal) => {
    if (!from.includes(e.status)) refuse(409, refusal);
    Object.assign(e, { status, reason: why });
  };
  const open = Date.parse(`${e.salesOpenAt}Z`) <= now() ? 'VENTES_OUVERTES' : 'PUBLIE';
  switch (m[2]) {
    case 'approve':
      if (organizers.find((o) => o.id === e.organizerId)?.status !== 'VALIDE')
        refuse(403, 'Compte organisateur non validé');
      move(['EN_ATTENTE'], 'PUBLIE', null, 'Seul un événement en attente peut être validé');
      e.ticketCategories.forEach((t) => (t.available = t.capacity));
      break;
    case 'reject':
      move(['EN_ATTENTE'], 'BROUILLON', reason(), 'Seul un événement en attente peut être refusé');
      break;
    case 'suspend':
      move(VISIBLE, 'SUSPENDU', reason(), 'Seul un événement publié peut être suspendu');
      break;
    case 'resume':
      move(['SUSPENDU'], open, null, "Cet événement n'est pas suspendu");
      break;
    case 'cancel':
      move(
        [...VISIBLE, 'SUSPENDU'],
        'ANNULE',
        null,
        'Seul un événement publié ou suspendu peut être annulé',
      );
      bookings
        .filter((b) => b.eventId === e.id && b.status === 'CONFIRMED')
        .forEach((b) => Object.assign(b, { status: 'CANCELLED', refund: 'DONE' }));
  }
  return [200, publicDetail(e)];
}

function api(request, url, body) {
  settle();
  const path = url.pathname;
  const route = (method, pattern) => (request.method === method ? pattern.exec(path) : null);
  let m;
  if (request.method === 'GET' && path === '/api/events/featured') {
    const sold = new Map();
    for (const booking of bookings) {
      if (booking.status === 'CONFIRMED') {
        sold.set(booking.eventId, (sold.get(booking.eventId) ?? 0) + booking.quantity);
      }
    }
    const featured = events
      .filter(
        (event) =>
          event.status === 'VENTES_OUVERTES' &&
          Date.parse(event.eventDate) > now() &&
          detail(event).ticketCategories.some((tier) => tier.available > 0),
      )
      .sort(
        (a, b) =>
          (sold.get(b.id) ?? 0) - (sold.get(a.id) ?? 0) ||
          a.eventDate.localeCompare(b.eventDate) ||
          a.id - b.id,
      )
      .slice(0, 5);
    return [
      200,
      featured.map(
        ({ ticketCategories, description: _d, reason: _r, organizerId: _o, ...event }) => ({
          ...event,
          minPrice: Math.min(...ticketCategories.map((tier) => tier.price)),
        }),
      ),
    ];
  }
  if (route('GET', /^\/api\/events$/)) return [200, search(url.searchParams)];
  if ((m = route('GET', /^\/api\/events\/(\d+)$/))) {
    const e = events.find((x) => x.id === Number(m[1]) && VISIBLE.includes(x.status));
    return [200, e ? publicDetail(e) : refuse(404, 'Événement introuvable')];
  }
  if ((m = route('POST', /^\/demo\/bookings\/(\d+)$/))) {
    const { left, payment } = Object.fromEntries(url.searchParams);
    if (left) bookings.find((b) => b.id === Number(m[1])).expires = now() + Number(left) * 1000;
    if (payment) nextPayment.set(Number(m[1]), payment);
    return [204];
  }
  if (/^\/api\/(organizers|events\/)/.test(path)) return admin(request, path, url, body);
  const client = userOf(request, 'CLIENT');
  if ((m = route('POST', /^\/api\/queue\/(\d+)\/join$/))) {
    if (queueStatus(Number(m[1]), client).state === 'NOT_IN_QUEUE')
      queues.set(`${m[1]}:${client}`, { joined: now() });
    return [200, queueStatus(Number(m[1]), client)];
  }
  if ((m = route('GET', /^\/api\/queue\/(\d+)\/status$/)))
    return [200, queueStatus(Number(m[1]), client)];
  if ((m = route('DELETE', /^\/api\/queue\/(\d+)$/)))
    return [204, void queues.delete(`${m[1]}:${client}`)];
  if (route('POST', /^\/api\/bookings$/)) return [201, view(create(client, JSON.parse(body)))];
  if (route('GET', /^\/api\/bookings\/me$/))
    return [200, bookings.filter((b) => b.client === client).map(view)];
  if ((m = /^\/api\/bookings\/(\d+)(\/cancel|\/pay)?$/.exec(path))) {
    const b =
      bookings.find((x) => x.id === Number(m[1]) && x.client === client) ??
      refuse(404, 'Commande introuvable');
    if (m[2] === '/pay') return [200, pay(b, request.headers['idempotency-key'])];
    if (m[2] === '/cancel') {
      if (b.key) refuse(409, 'Un paiement est en cours, la commande ne peut plus être annulée');
      if (b.status !== 'PENDING')
        refuse(409, 'Seule une commande en attente de paiement peut être annulée');
      b.status = 'CANCELLED';
      tierOf(b).available += b.quantity;
    }
    return [200, view(b)];
  }
  return refuse(404);
}

createServer((request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  if (/^http:\/\/localhost:\d+$/.test(request.headers.origin ?? '')) {
    response.setHeader('Access-Control-Allow-Origin', request.headers.origin);
    response.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  let body = '';
  request.on('data', (chunk) => (body += chunk));
  request.on('end', () => {
    if (url.pathname.startsWith('/realms/')) {
      return keycloak(request, response, url, body);
    }
    try {
      const [status, result] = api(request, url, body);
      json(response, status, result);
    } catch (error) {
      const status = error instanceof Refusal ? error.status : 500;
      json(response, status, {
        type: 'about:blank',
        status,
        detail: error.message,
        instance: url.pathname,
      });
    }
  });
}).listen(PORT, 'localhost', () =>
  console.log(`MOCK gateway and sign-in on http://localhost:${PORT}`),
);
