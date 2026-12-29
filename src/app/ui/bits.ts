import { Component, computed, input } from '@angular/core';
import { BookingStatus } from '../core/models';
import { Icon, IconName } from './icon';

/** The name runs from wide to narrow, like the countdown digits. */
@Component({
  selector: 'app-wordmark',
  template: `
    <svg viewBox="0 0 32 24" aria-hidden="true">
      <path class="stub" d="M1 1h30v7a4 4 0 0 0 0 8v7H1v-7a4 4 0 0 0 0-8z" />
      <path class="f" d="M9 5h14v4h-7.5v2.5H21v4h-5.5V19H10z" />
    </svg>
    <span class="wide">Flash</span><span class="narrow">Tix</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      font-size: 1.375rem;
      font-weight: 850;
      line-height: 1;
      letter-spacing: -0.02em;
    }
    svg {
      height: 1.1em;
      margin-right: 0.35em;
    }
    .stub {
      fill: var(--wordmark-stub, var(--blue-600));
    }
    .f {
      fill: var(--wordmark-letter, var(--lemon-400));
    }
    .wide {
      font-stretch: var(--width-wide);
    }
    .narrow {
      font-stretch: var(--width-narrow);
    }
  `,
})
export class Wordmark {}

/** Marks anything that no backend endpoint provides. */
@Component({
  selector: 'app-mock',
  template: `MOCK<span class="sr-only">: {{ why() }}</span>`,
  styles: `
    :host {
      display: inline-block;
      margin-left: var(--space-1);
      padding: 0 0.4em;
      border: 1.5px dashed currentColor;
      border-radius: 3px;
      font-size: 0.75rem;
      font-weight: 700;
      line-height: 1.5;
      vertical-align: middle;
    }
  `,
  host: { '[title]': 'why()' },
})
export class MockTag {
  readonly why = input.required<string>();
}

/** Empty and error states: what happened, then what to do. Put the action inside. */
@Component({
  selector: 'app-message',
  imports: [Icon],
  template: `
    <app-icon [name]="icon()" />
    <h2>{{ heading() }}</h2>
    <p class="muted">{{ body() }}</p>
    <div class="row"><ng-content /></div>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
      justify-items: start;
      max-width: 34rem;
      padding-block: var(--space-6);
    }
    app-icon {
      font-size: 1.75rem;
      color: var(--action);
    }
    :host(.error) app-icon {
      color: var(--danger);
    }
  `,
  host: { '[class.error]': 'error()', '[attr.role]': "error() ? 'alert' : null" },
})
export class Message {
  readonly heading = input.required<string>();
  readonly body = input.required<string>();
  readonly icon = input<IconName>('alert');
  readonly error = input(false);
}

const STATUS: Record<BookingStatus, { text: string; icon: IconName }> = {
  PENDING: { text: 'Waiting for payment', icon: 'clock' },
  CONFIRMED: { text: 'Confirmed', icon: 'check' },
  EXPIRED: { text: 'Expired', icon: 'alert' },
  CANCELLED: { text: 'Cancelled', icon: 'close' },
};

@Component({
  selector: 'app-booking-status',
  imports: [Icon],
  template: `<app-icon [name]="view().icon" />{{ view().text }}`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      padding: var(--space-1) var(--space-2);
      border-radius: 4px;
      background: var(--neutral-bg);
      font-size: var(--text-sm);
      font-weight: 650;
      white-space: nowrap;
    }
    :host(.PENDING) {
      background: var(--flash);
      color: var(--on-flash);
    }
    :host(.CONFIRMED) {
      background: var(--success-bg);
      color: var(--success);
    }
    :host(.EXPIRED) {
      background: var(--danger-bg);
      color: var(--danger);
    }
  `,
  host: { '[class]': 'status()' },
})
export class BookingStatusBadge {
  readonly status = input.required<BookingStatus>();
  protected readonly view = computed(() => STATUS[this.status()]);
}
