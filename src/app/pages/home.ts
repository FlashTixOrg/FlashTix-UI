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

const HERO_GLIDE_MS = 2400;
const HERO_INTERVAL_MS = 6500;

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

  protected readonly heroEvents = computed(() => {
    const featured = this.featured.hasValue() ? this.featured.value() : [];
    // Older catalog servers return only three ranked events.
    if (featured.length >= 5 || this.filtered() || !this.results.hasValue()) return featured;
    const picks = new Map(featured.map((event) => [event.id, event]));
    const now = Date.now();
    for (const event of this.results.value().events) {
      if (
        event.status === 'VENTES_OUVERTES' &&
        Date.parse(event.eventDate) > now &&
        !picks.has(event.id)
      ) {
        picks.set(event.id, event);
        if (picks.size === 5) break;
      }
    }
    return [...picks.values()];
  });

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
  private heroFrame: number | null = null;
  private lastHeroInteraction = 0;

  constructor() {
    effect((cleanup) => {
      const viewport = this.heroViewport()?.nativeElement;
      if (!viewport) return;
      const count = this.heroEvents().length;
      const initial = count > 1 ? count : 0;
      // Only notify Angular when the nearest card changes.
      const track = () => this.trackHero(viewport);
      viewport.addEventListener('scroll', track, { passive: true });
      const frame = window.requestAnimationFrame(() => {
        this.scrollToHero(viewport, initial, true);
        this.trackHero(viewport);
      });
      cleanup(() => {
        viewport.removeEventListener('scroll', track);
        window.cancelAnimationFrame(frame);
        this.cancelHeroGlide(viewport);
        window.clearTimeout(this.heroSettleTimer);
        this.heroSettleTimer = 0;
      });
    });

    effect((cleanup) => {
      const viewport = this.heroViewport()?.nativeElement;
      const count = this.heroEvents().length;
      if (!viewport || count < 2) return;

      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const interrupt = () => {
        this.lastHeroInteraction = Date.now();
        if (this.heroFrame !== null) {
          this.cancelHeroGlide(viewport);
          this.trackHero(viewport);
        }
      };
      viewport.addEventListener('pointerdown', interrupt, { passive: true });
      viewport.addEventListener('wheel', interrupt, { passive: true });
      viewport.addEventListener('focusin', interrupt);
      motion.addEventListener('change', interrupt);
      window.addEventListener('resize', interrupt);

      const timer = window.setInterval(() => {
        if (
          this.heroFrame !== null ||
          motion.matches ||
          document.hidden ||
          viewport.matches(':focus-within') ||
          Date.now() - this.lastHeroInteraction < HERO_INTERVAL_MS
        )
          return;

        this.scrollToHero(viewport, this.activeSlide() + 1);
      }, HERO_INTERVAL_MS);

      cleanup(() => {
        window.clearInterval(timer);
        viewport.removeEventListener('pointerdown', interrupt);
        viewport.removeEventListener('wheel', interrupt);
        viewport.removeEventListener('focusin', interrupt);
        motion.removeEventListener('change', interrupt);
        window.removeEventListener('resize', interrupt);
      });
    });
  }

  private trackHero(viewport: HTMLElement): void {
    // Programmatic motion already knows its geometry; avoid layout reads on every frame.
    if (this.heroFrame !== null) return;
    // Equal-width cards, no gap, and the first card is centered by the track padding.
    const first = viewport.firstElementChild;
    if (!first) return;
    const width = first.getBoundingClientRect().width;
    if (!width) return;
    const index = Math.round(viewport.scrollLeft / width);
    this.activeSlide.set(Math.max(0, Math.min(index, viewport.children.length - 1)));
    window.clearTimeout(this.heroSettleTimer);
    this.heroSettleTimer = window.setTimeout(() => {
      this.heroSettleTimer = 0;
      this.recenterHero(viewport);
    }, 160);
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
    this.lastHeroInteraction = Date.now();
    const count = this.heroEvents().length;
    if (count < 2) return;
    const current = this.activeSlide();
    const nearest = index + Math.round((current - index) / count) * count;
    this.scrollToHero(viewport, nearest >= 0 && nearest < count * 3 ? nearest : index);
  }

  protected stepHero(viewport: HTMLElement, direction: number): void {
    if (this.heroEvents().length < 2) return;
    this.lastHeroInteraction = Date.now();
    this.recenterHero(viewport);
    this.scrollToHero(viewport, this.activeSlide() + direction);
  }

  protected heroKey(event: Event, viewport: HTMLElement, direction: number): void {
    if (event.target !== viewport) return;
    event.preventDefault();
    this.stepHero(viewport, direction);
  }

  private cancelHeroGlide(viewport: HTMLElement): void {
    if (this.heroFrame !== null) window.cancelAnimationFrame(this.heroFrame);
    this.heroFrame = null;
    viewport.classList.remove('hero-gliding');
  }

  private scrollToHero(viewport: HTMLElement, index: number, wraps = false): void {
    const card = viewport.children.item(index) as HTMLElement | null;
    if (!card) return;

    this.cancelHeroGlide(viewport);
    window.clearTimeout(this.heroSettleTimer);
    this.heroSettleTimer = 0;

    // Measure once. Frame callbacks only write scrollLeft and change the active card
    // when its center becomes the closest, keeping Angular work to a minimum.
    const width = card.offsetWidth;
    const target = card.offsetLeft - (viewport.clientWidth - width) / 2;
    const start = viewport.scrollLeft;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (wraps || reducedMotion || Math.abs(target - start) < 1 || !width) {
      viewport.scrollTo({ left: target, behavior: 'instant' });
      this.activeSlide.set(index);
      return;
    }

    const duration = HERO_GLIDE_MS * Math.max(1, Math.min(1.5, Math.abs(target - start) / width));
    const startedAt = performance.now();
    const lastIndex = viewport.children.length - 1;
    // Keep CSS scroll snapping from fighting the animation's intermediate positions.
    viewport.classList.add('hero-gliding');
    const glide = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));
      const eased = (1 - Math.cos(Math.PI * progress)) / 2;
      const position = start + (target - start) * eased;
      viewport.scrollLeft = position;
      const nearest = Math.max(
        0,
        Math.min(lastIndex, Math.round(index + (position - target) / width)),
      );
      if (nearest !== this.activeSlide()) this.activeSlide.set(nearest);

      if (progress < 1) {
        this.heroFrame = window.requestAnimationFrame(glide);
      } else {
        this.cancelHeroGlide(viewport);
        this.activeSlide.set(index);
        this.recenterHero(viewport);
      }
    };
    this.heroFrame = window.requestAnimationFrame(glide);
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
