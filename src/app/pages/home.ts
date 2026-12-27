import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EventsApi } from '../core/api';
import { serverInstant } from '../core/hold-clock';
import { DiscoveryService } from '../core/discovery';
import {
  CATEGORY_LABELS,
  EVENT_CATEGORIES,
  EventCategory,
  EventFilter,
  EventPage,
  EventSummary,
} from '../core/models';
import { describeError } from '../core/problem';
import { Message, MockTag } from '../ui/bits';
import { Countdown } from '../ui/countdown';
import { EventCard, SaleBadge } from '../ui/event-card';
import { MadPipe, WhenPipe } from '../ui/format';
import { Icon } from '../ui/icon';
import { Poster } from '../ui/poster';

@Component({
  selector: 'app-home-page',
  imports: [
    Countdown,
    EventCard,
    Icon,
    MadPipe,
    Message,
    MockTag,
    Poster,
    RouterLink,
    SaleBadge,
    WhenPipe,
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage {
  private readonly api = inject(EventsApi);
  private readonly discovery = inject(DiscoveryService);
  private readonly router = inject(Router);

  // Filters live in the URL, so back, reload and sharing all keep them.
  readonly q = input<string>();
  readonly city = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly maxPrice = input<string>();
  readonly category = input<string>();
  readonly page = input<string>();

  protected readonly cities = this.discovery.cities();
  protected readonly categories = EVENT_CATEGORIES.map((code) => ({
    code,
    label: CATEGORY_LABELS[code],
  }));
  protected readonly day = 86_400_000;
  protected readonly dateError = signal(false);

  private readonly filter = computed<EventFilter & { q?: string }>(() => ({
    q: this.q()?.trim() || undefined,
    city: this.city() || undefined,
    from: this.from() || undefined,
    to: this.to() || undefined,
    maxPrice: Number(this.maxPrice()) > 0 ? Number(this.maxPrice()) : undefined,
    category: EVENT_CATEGORIES.find((c) => c === this.category()),
    page: Math.max(0, Math.trunc(Number(this.page()) || 1) - 1),
  }));

  protected readonly filtered = computed(() =>
    Object.entries(this.filter()).some(([name, value]) => name !== 'page' && value !== undefined),
  );

  protected readonly featured = rxResource({ stream: () => this.discovery.featured() });
  protected readonly lead = computed(() =>
    this.featured.hasValue() ? this.featured.value().at(0) : undefined,
  );
  protected readonly others = computed(() =>
    this.featured.hasValue() ? this.featured.value().slice(1) : [],
  );

  protected readonly results = rxResource({
    params: () => this.filter(),
    stream: ({ params: { q, ...filter } }) =>
      q
        ? this.discovery.searchByName(q, filter).pipe(
            map((events): EventPage => ({
              events,
              page: 0,
              totalPages: 1,
              totalEvents: events.length,
            })),
          )
        : this.api.search(filter),
  });
  protected readonly problem = computed(() => describeError(this.results.error()));

  protected opensAt(event: EventSummary): number | null {
    const at = serverInstant(event.salesOpenAt);
    return event.status === 'PUBLIE' && at > Date.now() ? at : null;
  }

  protected apply(submit: Event): void {
    submit.preventDefault();
    const data = new FormData(submit.target as HTMLFormElement);
    const value = (name: string) => String(data.get(name) ?? '').trim() || null;
    const [from, to] = [value('from'), value('to')];
    this.dateError.set(!!from && !!to && from > to);
    if (!this.dateError()) {
      this.go({
        q: value('q'),
        city: value('city'),
        from,
        to,
        maxPrice: value('maxPrice'),
        page: null,
      });
    }
  }

  protected pick(category: EventCategory | null): void {
    this.go({ category, page: null });
  }

  protected clear(): void {
    this.dateError.set(false);
    void this.router.navigate(['/']);
  }

  private go(queryParams: Record<string, string | null>): void {
    void this.router.navigate(['/'], { queryParams, queryParamsHandling: 'merge' });
  }
}
