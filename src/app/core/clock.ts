import { DestroyRef, inject, Service, signal } from '@angular/core';

/** One shared tick for every countdown on the page. */
@Service()
export class Clock {
  private readonly tick = signal(Date.now());
  readonly now = this.tick.asReadonly();

  /** For callers that just received a deadline and cannot wait for the next tick. */
  sync(): void {
    this.tick.set(Date.now());
  }

  constructor() {
    const timer = setInterval(() => this.tick.set(Date.now()), 500);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
