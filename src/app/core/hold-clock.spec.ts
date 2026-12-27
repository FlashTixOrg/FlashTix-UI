import { holdDeadline } from './hold-clock';

const SERVER = Date.parse('2026-06-20T18:00:00Z');
/** What a server in the given zone writes for a real instant. */
const zoneless = (instant: number, offsetHours: number) =>
  new Date(instant + offsetHours * 3_600_000).toISOString().slice(0, 23);

describe('holdDeadline', () => {
  for (const offset of [0, 1, -5, 5.75]) {
    it(`finds the time left when the server is at UTC${offset >= 0 ? '+' : ''}${offset}`, () => {
      const expiresAt = zoneless(SERVER + 200_000, offset);
      expect(holdDeadline(expiresAt, SERVER, SERVER) - SERVER).toBe(200_000);
    });
  }

  it('ignores a device clock that is wrong', () => {
    const device = SERVER + 47 * 60_000;
    expect(holdDeadline(zoneless(SERVER + 90_000, 1), SERVER, device) - device).toBe(90_000);
  });

  it('reports a hold that ended a moment ago as over', () => {
    expect(holdDeadline(zoneless(SERVER - 12_000, 1), SERVER, SERVER)).toBe(SERVER - 12_000);
  });

  it('never shows more than five minutes', () => {
    expect(holdDeadline(zoneless(SERVER + 300_900, 0), SERVER, SERVER) - SERVER).toBe(300_000);
  });

  it('reads nanoseconds as sent by Java', () => {
    expect(holdDeadline('2026-06-20T18:01:00.123456789', SERVER, SERVER) - SERVER).toBe(60_123);
  });
});
