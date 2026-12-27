import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { EventsApi } from '../core/api';
import { ArtworkService } from '../core/artwork';
import { serverInstant } from '../core/hold-clock';
import { Clock } from '../core/clock';
import { CATEGORY_LABELS, EventDetail, MAX_TICKETS, TicketTier } from '../core/models';
import { describeError, statusOf } from '../core/problem';
import { Message, MockTag } from '../ui/bits';
import { Countdown } from '../ui/countdown';
import { SaleBadge } from '../ui/event-card';
import { MadPipe, WhenPipe } from '../ui/format';
import { Fuse } from '../ui/fuse';
import { Icon } from '../ui/icon';
import { Poster } from '../ui/poster';

/** Catalog reads stock every 30 s, so asking more often is pointless. */
const REFRESH_MS = 30_000;

@Component({
  selector: 'app-event-page',
  imports: [
    Countdown,
    Fuse,
    Icon,
    MadPipe,
    Message,
    MockTag,
    Poster,
    RouterLink,
    SaleBadge,
    WhenPipe,
  ],
  templateUrl: './event.html',
  styleUrl: './event.scss',
})
export class EventPageView {
  private readonly api = inject(EventsApi);
  private readonly router = inject(Router);
  private readonly clock = inject(Clock);

  readonly id = input.required({ transform: numberAttribute });

  protected readonly labels = CATEGORY_LABELS;
  protected readonly day = 86_400_000;
  protected readonly event = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.api.find(params),
  });
  private readonly loaded = computed(() =>
    this.event.hasValue() ? this.event.value() : undefined,
  );

  private readonly artwork = inject(ArtworkService);
  protected readonly photo = computed(() => {
    const event = this.loaded();
    return event ? this.artwork.photoFor(event.category, event.city) : null;
  });

  private readonly picked = signal<string | null>(null);
  protected readonly tier = computed<TicketTier | undefined>(() => {
    const tiers = this.loaded()?.ticketCategories ?? [];
    return (
      tiers.find((t) => t.code === this.picked() && t.available !== 0) ??
      tiers.find((t) => t.available !== 0)
    );
  });
  protected readonly max = computed(() =>
    Math.min(MAX_TICKETS, this.tier()?.available ?? MAX_TICKETS),
  );
  protected readonly quantity = linkedSignal<number, number>({
    source: this.max,
    computation: (max, previous) => Math.max(1, Math.min(max, previous?.value ?? 1)),
  });
  protected readonly total = computed(() => (this.tier()?.price ?? 0) * this.quantity());

  protected readonly opensAt = computed(() => {
    const event = this.loaded();
    return event?.status === 'PUBLIE' ? serverInstant(event.salesOpenAt) : null;
  });
  protected readonly opening = computed(() => (this.opensAt() ?? Infinity) <= this.clock.now());
  protected readonly notFound = computed(() => statusOf(this.event.error()) === 404);
  protected readonly problem = computed(() => describeError(this.event.error()));

  constructor() {
    let last = Date.now();
    const timer = setInterval(() => {
      // Sales open within 10 s of the announced time: look more often then.
      const wait = this.opening() ? 5_000 : REFRESH_MS;
      if (!document.hidden && this.event.hasValue() && Date.now() - last >= wait) {
        last = Date.now();
        const id = this.id();
        this.api.find(id).subscribe({
          next: (event) => id === this.id() && this.event.set(event),
          error: () => undefined, // keep what is on screen
        });
      }
    }, 1_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected pick(tier: TicketTier): void {
    this.picked.set(tier.code);
  }

  protected share(tier: TicketTier): number {
    return (tier.available ?? tier.capacity) / tier.capacity;
  }

  /** Facts only: the count comes from Inventory. */
  protected stock(tier: TicketTier): string {
    if (tier.available === null) {
      return `${tier.capacity} tickets in total`;
    }
    if (tier.available === 0) {
      return 'Sold out';
    }
    return `${tier.available} of ${tier.capacity} left`;
  }

  protected reserve(event: EventDetail): void {
    void this.router.navigate(['/checkout', event.id], {
      queryParams: { tier: this.tier()?.code, qty: this.quantity() },
    });
  }
}
