import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Clock } from '../core/clock';
import { serverInstant } from '../core/hold-clock';
import { EventSummary } from '../core/models';
import { formatLeft, MadPipe, WhenPipe } from './format';
import { Icon, IconName } from './icon';
import { Poster } from './poster';

const DAY = 86_400_000;

/** Urgency comes only from facts in EventSummary: status, sales opening time and flash sale. */
export function saleBadge(
  event: Pick<EventSummary, 'status' | 'salesOpenAt' | 'flashSale'>,
  now: number,
): { text: string; icon: IconName; tone: 'flash' | 'plain' | 'over' } {
  if (event.status === 'COMPLET') {
    return { text: 'Sold out', icon: 'close', tone: 'over' };
  }
  if (event.status === 'PUBLIE') {
    const left = serverInstant(event.salesOpenAt) - now;
    if (left <= 0) {
      return { text: 'Opening now', icon: 'clock', tone: 'flash' };
    }
    return {
      text: `Opens in ${formatLeft(left)}`,
      icon: 'clock',
      tone: left < DAY ? 'flash' : 'plain',
    };
  }
  return event.flashSale
    ? { text: 'Flash sale on now', icon: 'bolt', tone: 'flash' }
    : { text: 'On sale', icon: 'ticket', tone: 'plain' };
}

@Component({
  selector: 'app-sale-badge',
  imports: [Icon],
  template: `<app-icon [name]="badge().icon" /><span class="num">{{ badge().text }}</span>`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      padding: var(--space-1) var(--space-2);
      border-radius: 4px;
      background: var(--bg-raised);
      color: var(--text);
      font-size: var(--text-sm);
      font-weight: 650;
    }
    :host(.plain) {
      background: var(--available-bg, var(--bg-raised));
      color: var(--available-text, var(--text));
    }
    :host(.flash) {
      background: var(--flash);
      color: var(--on-flash);
    }
    :host(.over) {
      background: var(--night-950);
      color: var(--white);
    }
  `,
  host: { '[class]': 'badge().tone' },
})
export class SaleBadge {
  private readonly clock = inject(Clock);
  readonly event = input.required<Pick<EventSummary, 'status' | 'salesOpenAt' | 'flashSale'>>();
  protected readonly badge = computed(() => saleBadge(this.event(), this.clock.now()));
}

@Component({
  selector: 'app-event-card',
  imports: [RouterLink, Poster, SaleBadge, MadPipe, WhenPipe],
  template: `
    <div class="art">
      <app-poster
        [category]="event().category"
        [eventId]="event().id"
        [coverPhotoUrl]="event().coverPhotoUrl"
        [city]="event().city"
      />
      <app-sale-badge [event]="event()" />
    </div>
    <div class="details">
      <p class="small muted">{{ event().eventDate | when }}</p>
      <h3>{{ event().title }}</h3>
      <p class="small muted">{{ event().venue }}, {{ event().city }}</p>
      <div class="booking">
        <p class="price">
          From <strong class="num">{{ event().minPrice | mad }}</strong>
        </p>
        <a
          class="btn"
          [routerLink]="['/events', event().id]"
          [attr.aria-label]="'See tickets for ' + event().title"
        >
          See tickets
        </a>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      border: 1px solid var(--line);
      border-radius: var(--radius-panel);
      background: var(--bg-raised);
    }
    .art {
      position: relative;
      overflow: hidden;
      border-radius: var(--radius-panel) var(--radius-panel) 0 0;
    }
    app-poster {
      aspect-ratio: 16 / 9;
      border-radius: 0;
    }
    app-sale-badge {
      position: absolute;
      left: var(--space-3);
      bottom: var(--space-3);
    }
    .details {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--space-2);
      padding: var(--space-4);
    }
    h3 {
      font-family: var(--display-font, var(--font));
      font-size: var(--text-lg);
    }
    .booking {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      margin-top: auto;
      padding-top: var(--space-3);
    }
    .booking .btn {
      padding-inline: var(--space-3);
    }
    .price {
      font-size: var(--text-sm);
    }
    .price strong {
      display: block;
      font-size: var(--text-md);
    }
    @media (hover: hover) and (prefers-reduced-motion: no-preference) {
      :host,
      app-poster {
        transition:
          transform 200ms ease,
          box-shadow 200ms ease;
      }
      :host(:hover) {
        transform: translateY(-3px);
        box-shadow: 0 12px 24px rgb(86 36 0 / 10%);
      }
      :host(:hover) app-poster {
        transform: scale(1.025);
      }
    }
  `,
  host: { 'data-plays-art': '' },
})
export class EventCard {
  readonly event = input.required<EventSummary>();
}
