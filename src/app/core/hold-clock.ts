import { environment } from '../../environments/environment';
import { HOLD_MS } from './models';

const QUARTER_HOUR = 15 * 60_000;
/** The Date header is truncated to the second. */
const SLACK = 2_000;

/**
 * Converts `expiresAt`, which the backend sends without a time zone, to a deadline on this device's clock.
 *
 * UTC offsets are multiples of 15 minutes and a hold lasts at most 5, so the remainder of
 * `expiresAt - now` modulo 15 minutes is the real time left, whatever zone the server runs in.
 * It also absorbs a wrong device clock, because `serverNow` comes from the response's Date header.
 * Only meaningful for PENDING bookings. The backend stays the judge of what is payable.
 */
export function holdDeadline(expiresAt: string, serverNow: number, deviceNow: number): number {
  const gap = Date.parse(expiresAt.replace(/Z$/, '') + 'Z') - serverNow;
  let left = ((gap % QUARTER_HOUR) + QUARTER_HOUR) % QUARTER_HOUR;
  if (left > HOLD_MS + SLACK) {
    left -= QUARTER_HOUR; // already past
  }
  return deviceNow + Math.min(left, HOLD_MS);
}

/** The real instant of a zoneless backend date, for countdowns. Dates shown as text need no conversion. */
export function serverInstant(value: string): number {
  return Date.parse(value.replace(/Z$/, '') + environment.backendUtcOffset);
}
