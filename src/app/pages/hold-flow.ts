import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { BookingsApi } from '../core/api';
import { Clock } from '../core/clock';
import { Booking, MIN_TIME_TO_PAY_MS } from '../core/models';
import { PaymentKeys } from '../core/payment-keys';
import { describeError, statusOf } from '../core/problem';

export type HoldView =
  | 'loading'
  | 'error'
  /** Can be paid now. */
  | 'payable'
  | 'paying'
  /** Payment sent. The final status arrives later, through Kafka. */
  | 'settling'
  /** Under 30 s left: the backend refuses payment. */
  | 'too-late'
  /** The hold is over and the backend has not closed the booking yet. */
  | 'releasing'
  | 'closed';

const POLL_MS = 2_500;
/** Answers that prove the backend refused before it recorded a payment attempt. */
const NOT_STARTED = [400, 401, 403, 404];

/** Everything that can happen to one booking between the hold and its final status. */
@Injectable()
export class HoldFlow {
  private readonly api = inject(BookingsApi);
  private readonly keys = inject(PaymentKeys);
  private readonly clock = inject(Clock);

  private id = 0;
  private fetching = false;
  private readonly current = signal<Booking | null>(null);
  private readonly busy = signal<'paying' | 'cancelling' | null>(null);
  private readonly started = signal(false);

  readonly booking = this.current.asReadonly();
  readonly loadError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  /** Known only in the tab that paid: the backend does not return it with the booking. */
  readonly outcome = signal<'ACCEPTED' | 'REFUSED' | null>(null);
  readonly cancelling = computed(() => this.busy() === 'cancelling');
  readonly paymentStarted = this.started.asReadonly();

  readonly left = computed(() => Math.max(0, (this.current()?.deadline ?? 0) - this.clock.now()));

  readonly view = computed<HoldView>(() => {
    const booking = this.current();
    if (!booking) {
      return this.loadError() ? 'error' : 'loading';
    }
    if (booking.status !== 'PENDING') {
      return 'closed';
    }
    if (this.busy() === 'paying') {
      return 'paying';
    }
    if (this.outcome()) {
      return 'settling';
    }
    if (this.left() > MIN_TIME_TO_PAY_MS) {
      return 'payable';
    }
    if (this.started()) {
      return 'settling';
    }
    return this.left() > 0 ? 'too-late' : 'releasing';
  });

  readonly canCancel = computed(
    () => ['payable', 'too-late'].includes(this.view()) && !this.started() && !this.busy(),
  );

  constructor() {
    const poll = setInterval(() => {
      if (['settling', 'too-late', 'releasing'].includes(this.view())) {
        void this.refresh();
      }
    }, POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(poll));
  }

  async open(id: number): Promise<void> {
    this.id = id;
    this.current.set(null);
    this.outcome.set(null);
    this.actionError.set(null);
    this.started.set(this.keys.get(id) !== null);
    await this.refresh();
  }

  async refresh(): Promise<void> {
    if (this.fetching) {
      return;
    }
    const id = this.id;
    this.fetching = true;
    this.loadError.set(null);
    try {
      const booking = await firstValueFrom(this.api.find(id));
      if (id === this.id) {
        this.accept(booking);
      }
    } catch (error) {
      this.loadError.set(describeError(error));
    } finally {
      this.fetching = false;
    }
  }

  async pay(): Promise<void> {
    if (this.view() !== 'payable' || this.busy()) {
      return;
    }
    const known = this.started();
    // Saved before the call, so an interrupted attempt is retried with the same key.
    const key = this.keys.getOrCreate(this.id);
    this.started.set(true);
    this.actionError.set(null);
    this.busy.set('paying');
    try {
      const result = await firstValueFrom(this.api.pay(this.id, key));
      this.outcome.set(result.payment);
    } catch (error) {
      if (!known && NOT_STARTED.includes(statusOf(error))) {
        this.keys.forget(this.id);
        this.started.set(false);
      }
      this.actionError.set(describeError(error));
    } finally {
      this.busy.set(null);
    }
    await this.refresh();
  }

  async cancel(): Promise<void> {
    if (!this.canCancel()) {
      return;
    }
    this.actionError.set(null);
    this.busy.set('cancelling');
    try {
      this.accept(await firstValueFrom(this.api.cancel(this.id)));
    } catch (error) {
      this.actionError.set(describeError(error));
      await this.refresh();
    } finally {
      this.busy.set(null);
    }
  }

  private accept(booking: Booking): void {
    this.clock.sync();
    this.current.set(booking);
    if (booking.status !== 'PENDING') {
      this.keys.forget(booking.id);
    }
  }
}
