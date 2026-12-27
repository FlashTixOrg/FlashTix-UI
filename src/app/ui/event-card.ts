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
      <app-poster [category]="event().category" [eventId]="event().id" [city]="event().city" />
      <app-sale-badge [event]="event()" />
    </div>
    <h3>
      <a [routerLink]="['/events', event().id]">{{ event().title }}</a>
    </h3>
    <p class="small">{{ event().eventDate | when }}</p>
    <p class="small muted">{{ event().venue }}, {{ event().city }}</p>
    <p class="price">
      From <strong class="num">{{ event().minPrice | mad }}</strong>
    </p>
  `,
  styles: `
    :host {
      position: relative;
      display: grid;
      gap: var(--space-1);
      align-content: start;
    }
    .art {
      position: relative;
      margin-bottom: var(--space-2);
    }
    app-sale-badge {
      position: absolute;
      left: var(--space-3);
      bottom: var(--space-3);
      outline: 3px solid var(--bg);
    }
    a {
      color: inherit;
      text-decoration: none;
    }
    a::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    a:focus-visible {
      outline: none;
    }
    :host(:focus-within) {
      outline: 3px solid var(--focus);
      outline-offset: 6px;
      border-radius: var(--radius-control);
    }
    :host(:hover) a {
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 0.2em;
    }
  `,
  host: { 'data-plays-art': '' },
})
export class EventCard {
  readonly event = input.required<EventSummary>();
}
