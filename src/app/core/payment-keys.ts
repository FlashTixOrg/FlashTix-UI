import { Service } from '@angular/core';

/**
 * One Idempotency-Key per booking, kept across reloads and tabs so that every retry sends the same key.
 * Its presence also tells the UI that payment has started, which BookingResponse does not say.
 */
@Service()
export class PaymentKeys {
  private readonly memory = new Map<number, string>();

  get(bookingId: number): string | null {
    try {
      return localStorage.getItem(name(bookingId)) ?? this.memory.get(bookingId) ?? null;
    } catch {
      return this.memory.get(bookingId) ?? null;
    }
  }

  getOrCreate(bookingId: number): string {
    const existing = this.get(bookingId);
    if (existing) {
      return existing;
    }
    const key = newKey();
    this.memory.set(bookingId, key);
    try {
      localStorage.setItem(name(bookingId), key);
    } catch {
      // Storage blocked: the key still lives as long as this tab.
    }
    return key;
  }

  forget(bookingId: number): void {
    this.memory.delete(bookingId);
    try {
      localStorage.removeItem(name(bookingId));
    } catch {
      // nothing stored
    }
  }
}

function name(bookingId: number): string {
  return `flashtix.payment-key.${bookingId}`;
}

/** randomUUID only exists on HTTPS and localhost. */
function newKey(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}
