/** Invented events in real Moroccan places, shared by the demo server and tools/seed-events.mjs. */
const tier = (code, name, price, capacity, demoLeft = capacity) => ({
  code,
  name,
  price,
  capacity,
  demoLeft,
});
const event = (title, category, city, venue, days, hour, tiers, more = {}) => ({
  title,
  category,
  city,
  venue,
  days,
  hour,
  tiers,
  ...more,
});

/** `opensIn`: hours before sales open. `demoStatus` only applies to the demo server. */
export const EVENTS = [
  event('Jazz à la Kasbah', 'CONCERT', 'Tanger', 'Place de la Kasbah', 5, 20, [
    tier('STD', 'Standard', 120, 200, 64),
  ]),
  event(
    'Nuits de Bab Makina',
    'FESTIVAL',
    'Fès',
    'Bab Makina',
    9,
    19,
    [
      tier('FOSSE', 'Standing', 250, 800, 212),
      tier('TRIBUNE', 'Stand', 400, 300, 38),
      tier('VIP', 'Front row', 900, 4, 3),
    ],
    { flashSale: true },
  ),
  event(
    'Derby de Casablanca',
    'MATCH',
    'Casablanca',
    'Stade Mohammed V',
    12,
    18,
    [tier('NORD', 'North stand', 60, 4000, 0), tier('SUD', 'South stand', 60, 4000, 0)],
    { demoStatus: 'COMPLET' },
  ),
  event('Soirée au Théâtre Royal', 'THEATRE', 'Marrakech', 'Théâtre Royal', 14, 21, [
    tier('ORCH', 'Stalls', 180, 240, 91),
    tier('BALCON', 'Balcony', 110, 160, 0),
  ]),
  event(
    'Grand concert de Rabat',
    'CONCERT',
    'Rabat',
    'Théâtre Mohammed V',
    16,
    22,
    [tier('ORCH', 'Stalls', 300, 1500), tier('VIP', 'Box', 750, 120)],
    { flashSale: true, opensIn: 2.4 },
  ),
  event("Tbourida de l'Oriental", 'AUTRE', 'Oujda', 'Oasis de Sidi Yahya', 18, 21, [
    tier('STD', 'Seat', 150, 180, 17),
  ]),
  event('Grande affiche du Souss', 'MATCH', 'Agadir', 'Stade Adrar', 20, 17, [
    tier('STD', 'Open stand', 80, 6000, 2310),
  ]),
  event('Soirée chaâbi à la Corniche', 'CONCERT', 'Casablanca', 'Corniche Aïn Diab', 23, 20, [
    tier('STD', 'Seat', 200, 150, 80),
  ]),
  event('Contes et halqa du Nord', 'THEATRE', 'Tétouan', 'Place El Feddan', 25, 15, [
    tier('STD', 'Seat', 70, 90, 55),
  ]),
  event(
    "Rythmes gnaoua d'Essaouira",
    'FESTIVAL',
    'Essaouira',
    'Place Moulay Hassan',
    31,
    18,
    [tier('JOUR', 'Day pass', 220, 2000, 1480)],
    { opensIn: 96 },
  ),
  event('Arts populaires de Marrakech', 'FESTIVAL', 'Marrakech', 'Jemaa el-Fna', 34, 20, [
    tier('STD', 'Entry', 160, 300, 122),
  ]),
  event('Nuit du cinéma', 'AUTRE', 'Ouarzazate', 'Kasbah de Taourirt', 38, 20, [
    tier('STD', 'Entry', 90, 400, 350),
  ]),
  event('Festival de la place El Hedim', 'FESTIVAL', 'Meknès', 'Bab Mansour', 41, 19, [
    tier('STD', 'Seat', 50, 1200, 900),
  ]),
  event('Ahidous du Moyen Atlas', 'FESTIVAL', 'Khénifra', 'Plein air', 45, 16, [
    tier('STD', 'Entry', 100, 140, 61),
  ]),
  event('Rythmes amazighs', 'FESTIVAL', 'Agadir', 'Place Al Amal', 49, 19, [
    tier('STD', 'Entry', 130, 900, 640),
  ]),
];
