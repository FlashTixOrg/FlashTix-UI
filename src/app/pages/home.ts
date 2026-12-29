import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EventsApi } from '../core/api';
import { DiscoveryService } from '../core/discovery';
import {
  CATEGORY_LABELS,
  EVENT_CATEGORIES,
  EventCategory,
  EventFilter,
  EventPage,
} from '../core/models';
import { describeError } from '../core/problem';
import { Message, MockTag } from '../ui/bits';
import { EventCard, SaleBadge } from '../ui/event-card';
import { MadPipe, WhenPipe } from '../ui/format';
import { Icon } from '../ui/icon';
import { Poster } from '../ui/poster';

@Component({
  selector: 'app-home-page',
  imports: [EventCard, Icon, MadPipe, Message, MockTag, Poster, RouterLink, SaleBadge, WhenPipe],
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
  protected readonly heroEvents = computed(() =>
    this.featured.hasValue() ? this.featured.value() : [],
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

  private readonly heroViewport = viewChild<ElementRef<HTMLElement>>('slides');
  protected readonly heroSlides = computed(() => {
    const events = this.heroEvents();
    return events.length > 1 ? [...events, ...events, ...events] : events;
  });
  protected readonly activeSlide = signal(0);
  protected readonly activeEvent = computed(
    () => this.activeSlide() % Math.max(1, this.heroEvents().length),
  );
  private heroSettleTimer = 0;
  private lastHeroInteraction = 0;

  constructor() {
    effect((cleanup) => {
      const viewport = this.heroViewport()?.nativeElement;
      if (!viewport) return;
      const count = this.heroEvents().length;
      const initial = count > 1 ? count : 0;
      const frame = window.requestAnimationFrame(() => {
        this.scrollToHero(viewport, initial, true);
        this.trackHero(viewport);
      });
      cleanup(() => {
        window.cancelAnimationFrame(frame);
        window.clearTimeout(this.heroSettleTimer);
      });
    });

    effect((cleanup) => {
      const viewport = this.heroViewport()?.nativeElement;
      const count = this.heroEvents().length;
      if (!viewport || count < 2) return;

      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      let frame = 0;
      const stop = () => {
        window.cancelAnimationFrame(frame);
        viewport.classList.remove('hero-gliding');
      };
      const interrupt = () => {
        this.lastHeroInteraction = Date.now();
        stop();
      };
      viewport.addEventListener('pointerdown', interrupt, { passive: true });
      viewport.addEventListener('wheel', interrupt, { passive: true });
      viewport.addEventListener('focusin', interrupt);
      viewport.addEventListener('hero-interrupt', interrupt);
      motion.addEventListener('change', stop);

      const timer = window.setInterval(() => {
        if (
          motion.matches ||
          document.hidden ||
          viewport.matches(':focus-within') ||
          Date.now() - this.lastHeroInteraction < 3000
        )
          return;

        this.recenterHero(viewport);
        const card = viewport.children.item(this.activeSlide() + 1) as HTMLElement | null;
        if (!card) return;

        const start = viewport.scrollLeft;
        const target = card.offsetLeft - (viewport.clientWidth - card.offsetWidth) / 2;
        const startedAt = performance.now();
        viewport.classList.add('hero-gliding');
        const glide = (now: number) => {
          const progress = Math.min(1, (now - startedAt) / 1450);
          const eased = -(Math.cos(Math.PI * progress) - 1) / 2;
          viewport.scrollLeft = start + (target - start) * eased;
          if (progress < 1) frame = window.requestAnimationFrame(glide);
          else {
            stop();
            this.trackHero(viewport);
            this.recenterHero(viewport);
          }
        };
        frame = window.requestAnimationFrame(glide);
      }, 3000);

      cleanup(() => {
        window.clearInterval(timer);
        stop();
        viewport.removeEventListener('pointerdown', interrupt);
        viewport.removeEventListener('wheel', interrupt);
        viewport.removeEventListener('focusin', interrupt);
        viewport.removeEventListener('hero-interrupt', interrupt);
        motion.removeEventListener('change', stop);
      });
    });
  }

  protected trackHero(viewport: HTMLElement): void {
    const center = viewport.scrollLeft + viewport.clientWidth / 2;
    let nearest = 0;
    let distance = Infinity;
    Array.from(viewport.children).forEach((element, index) => {
      const card = element as HTMLElement;
      const gap = Math.abs(card.offsetLeft + card.offsetWidth / 2 - center);
      if (gap < distance) {
        nearest = index;
        distance = gap;
      }
    });
    this.activeSlide.set(nearest);
    window.clearTimeout(this.heroSettleTimer);
    if (!viewport.classList.contains('hero-gliding')) {
      if (nearest === 0 || nearest === viewport.children.length - 1) {
        this.recenterHero(viewport);
      } else {
        this.heroSettleTimer = window.setTimeout(() => this.recenterHero(viewport), 160);
      }
    }
  }

  private recenterHero(viewport: HTMLElement): void {
    const count = this.heroEvents().length;
    const index = this.activeSlide();
    if (count > 1 && (index < count || index >= count * 2)) {
      const middle = count + (index % count);
      this.activeSlide.set(middle);
      this.scrollToHero(viewport, middle, true);
    }
  }

  protected goToHero(viewport: HTMLElement, index: number): void {
    viewport.dispatchEvent(new Event('hero-interrupt'));
    this.scrollToHero(viewport, index);
  }

  protected stepHero(viewport: HTMLElement, direction: number): void {
    if (this.heroEvents().length < 2) return;
    viewport.dispatchEvent(new Event('hero-interrupt'));
    this.recenterHero(viewport);
    this.scrollToHero(viewport, this.activeSlide() + direction);
  }

  protected heroKey(event: Event, viewport: HTMLElement, direction: number): void {
    if (event.target !== viewport) return;
    event.preventDefault();
    this.stepHero(viewport, direction);
  }

  private scrollToHero(viewport: HTMLElement, index: number, wraps = false): void {
    const card = viewport.children.item(index) as HTMLElement | null;
    if (!card) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    viewport.scrollTo({
      left: card.offsetLeft - (viewport.clientWidth - card.offsetWidth) / 2,
      behavior: wraps || reducedMotion ? 'instant' : 'smooth',
    });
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
