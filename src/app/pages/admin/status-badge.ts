import { Component, computed, input } from '@angular/core';
import { EventStatus } from '../../core/models';
import { Icon, IconName } from '../../ui/icon';
import { EVENT_LABELS } from './shared';

const ICONS: Record<EventStatus, IconName> = {
  BROUILLON: 'minus',
  EN_ATTENTE: 'clock',
  PUBLIE: 'calendar',
  VENTES_OUVERTES: 'check',
  COMPLET: 'ticket',
  SUSPENDU: 'alert',
  TERMINE: 'minus',
  ANNULE: 'close',
};

@Component({
  selector: 'app-event-status',
  imports: [Icon],
  template: `<app-icon [name]="icon()" />{{ label() }}`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      justify-self: start;
      padding: 0.25rem 0.65rem;
      border-radius: 99px;
      background: var(--neutral-bg);
      font-size: var(--text-sm);
      font-weight: 650;
      white-space: nowrap;
    }
    :host(:is(.VENTES_OUVERTES, .PUBLIE)) {
      background: var(--success-bg);
      color: var(--success);
    }
    :host(:is(.SUSPENDU, .ANNULE)) {
      background: var(--danger-bg);
      color: var(--danger);
    }
  `,
  host: { '[class]': 'status()' },
})
export class EventStatusBadge {
  readonly status = input.required<EventStatus>();
  protected readonly icon = computed(() => ICONS[this.status()]);
  protected readonly label = computed(() => EVENT_LABELS[this.status()]);
}
