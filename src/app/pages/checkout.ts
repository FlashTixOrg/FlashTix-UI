import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, exhaustMap, filter, firstValueFrom, of, timer } from 'rxjs';
import { BookingsApi, EventsApi, QueueApi } from '../core/api';
import { Auth } from '../core/auth';
import { Clock } from '../core/clock';
import { MAX_TICKETS, QueueStatus } from '../core/models';
import { describeError, statusOf, TURN_EXPIRED } from '../core/problem';
import { Message } from '../ui/bits';
import { formatLeft, MadPipe, WhenPipe } from '../ui/format';
import { Icon } from '../ui/icon';
import { keepFocusOn } from '../ui/keep-focus';
import { Steps } from '../ui/steps';

const QUEUE_POLL_MS = 3_000;
const SEATS_PER_PAGE = 12;

/** Step 1: wait for a turn when it is a flash sale, then reserve. Paying happens on the booking page. */
@Component({
  selector: 'app-checkout-page',
  imports: [Icon, MadPipe, Message, RouterLink, Steps, WhenPipe],
  templateUrl: './checkout.html',
  styleUrls: ['./booking.scss', './checkout.scss'],
})
export class CheckoutPage {
  private readonly events = inject(EventsApi);
  private readonly queueApi = inject(QueueApi);
  private readonly bookings = inject(BookingsApi);
  private readonly router = inject(Router);
  private readonly clock = inject(Clock);
  private readonly destroyed = inject(DestroyRef);
  protected readonly auth = inject(Auth);

  readonly eventId = input.required({ transform: numberAttribute });
  readonly tier = input<string>();
  readonly qty = input<string>();

  protected readonly event = rxResource({
    params: () => this.eventId(),
    stream: ({ params }) => this.events.find(params),
  });
  protected readonly problem = computed(() => describeError(this.event.error()));
  protected readonly quantity = computed(() =>
    Math.min(MAX_TICKETS, Math.max(1, Math.trunc(Number(this.qty()) || 1))),
  );
  protected readonly chosen = computed(() => {
    const tiers = this.event.hasValue() ? this.event.value().ticketCategories : [];
    return tiers.length === 1 ? tiers[0] : tiers.find((t) => t.code === this.tier());
  });

  protected readonly seatOptions = computed(() => this.chosen()?.seats ?? []);
  protected readonly seats = linkedSignal({
    source: () => [this.eventId(), this.chosen()?.code, this.quantity()] as const,
    computation: (): string[] => [],
  });
  protected readonly seatSearch = linkedSignal({
    source: this.seatOptions,
    computation: () => '',
  });
  protected readonly matchingSeats = computed(() => {
    const search = this.seatSearch().trim().toLowerCase();
    return search
      ? this.seatOptions().filter((seat) => seat.toLowerCase().includes(search))
      : this.seatOptions();
  });
  protected readonly seatPage = linkedSignal({
    source: this.matchingSeats,
    computation: () => 0,
  });
  protected readonly seatPageCount = computed(() =>
    Math.ceil(this.matchingSeats().length / SEATS_PER_PAGE),
  );
  protected readonly visibleSeats = computed(() => {
    const start = this.seatPage() * SEATS_PER_PAGE;
    return this.matchingSeats().slice(start, start + SEATS_PER_PAGE);
  });
  protected readonly seatsComplete = computed(
    () =>
      !this.seatOptions().length ||
      (this.seats().length === this.quantity() &&
        this.seats().every((seat) => this.seatOptions().includes(seat))),
  );

  protected toggleSeat(seat: string): void {
    if (this.busy() || !this.seatOptions().includes(seat)) {
      return;
    }
    this.seats.update((selected) => {
      if (selected.includes(seat)) {
        return selected.filter((value) => value !== seat);
      }
      if (this.quantity() === 1) {
        return [seat];
      }
      return selected.length < this.quantity() ? [...selected, seat] : selected;
    });
  }

  protected readonly queue = signal<QueueStatus | null>(null);
  protected readonly queueLost = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Like the backend: when in doubt, the waiting room applies. */
  protected readonly flash = computed(
    () => this.event.hasValue() && this.event.value().flashSale !== false,
  );
  protected readonly turnLeft = computed(() => {
    const until = this.queue()?.tokenExpiresAt;
    return until ? formatLeft(Date.parse(until) - this.clock.now()) : null;
  });
  private readonly turnOver = computed(() => {
    const until = this.queue()?.tokenExpiresAt;
    return !!until && Date.parse(until) <= this.clock.now();
  });
  protected readonly wait = computed(() =>
    formatLeft((this.queue()?.estimatedWaitSeconds ?? 0) * 1000),
  );

  constructor() {
    keepFocusOn(() => this.queue()?.state);
    // Someone who reloads or comes back keeps their place.
    effect(() => {
      if (this.flash() && this.auth.isClient()) {
        untracked(() => void this.askQueue('status'));
      }
    });
    timer(QUEUE_POLL_MS, QUEUE_POLL_MS)
      .pipe(
        // At 0:00 the server decides: the clock of this device may be wrong.
        filter(() => (this.queue()?.state === 'WAITING' || this.turnOver()) && !this.busy()),
        exhaustMap(() => this.queueApi.status(this.eventId()).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(this.destroyed),
      )
      .subscribe((status) => {
        this.queueLost.set(status === null);
        // Ignore an answer that crossed a click on "Leave the queue" or "Reserve".
        if (!status || !this.queue() || this.busy()) {
          return;
        }
        if (this.queue()?.state === 'ADMITTED' && status.state !== 'ADMITTED') {
          this.error.set(TURN_EXPIRED);
        }
        this.queue.set(status);
      });
  }

  protected join(): Promise<void> {
    return this.askQueue('join');
  }

  protected async leave(): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.queueApi.leave(this.eventId()), { defaultValue: undefined });
      this.queue.set(null);
      await this.router.navigate(['/events', this.eventId()]);
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async reserve(): Promise<void> {
    const tier = this.chosen();
    if (!tier || this.busy() || !this.seatsComplete()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const booking = await firstValueFrom(
        this.bookings.create({
          eventId: this.eventId(),
          quantity: this.quantity(),
          category: tier.code,
          seats: this.seatOptions().length ? this.seats() : [],
          entryToken: this.queue()?.entryToken,
        }),
      );
      // Going back must not lead to a second reservation.
      await this.router.navigate(['/bookings', booking.id], { replaceUrl: true });
    } catch (error) {
      this.error.set(describeError(error));
      if (statusOf(error) === 403 && this.flash()) {
        this.queue.set(null);
      }
    } finally {
      this.busy.set(false);
    }
  }

  private async askQueue(call: 'join' | 'status'): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.queue.set(await firstValueFrom(this.queueApi[call](this.eventId())));
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.busy.set(false);
    }
  }
}
