import { Component, computed, inject, input } from '@angular/core';
import { Clock } from '../core/clock';
import { formatLeft } from './format';
import { Fuse } from './fuse';

/** Digits get narrower as time runs out, from 125% to 62% on Archivo's width axis. */
@Component({
  selector: 'app-countdown',
  imports: [Fuse],
  template: `
    <span
      class="digits num"
      role="timer"
      [attr.aria-label]="label()"
      [style.font-stretch]="width()"
      [style.--timer-characters]="text().length"
      >{{ text() }}</span
    >
    <app-fuse [left]="fraction()" />
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      min-width: 0;
      container-type: inline-size;
      gap: var(--space-3);
    }
    .digits {
      /* Fit the widest digits to the actual countdown column. */
      font-size: min(var(--text-timer), calc(125cqi / var(--timer-characters)));
      font-weight: 800;
      line-height: 1;
      overflow-wrap: anywhere;
      transition: font-stretch 500ms linear;
    }
  `,
})
export class Countdown {
  private readonly clock = inject(Clock);

  /** Timestamp in milliseconds. */
  readonly until = input.required<number>();
  /** Duration that counts as full. */
  readonly span = input.required<number>();
  readonly what = input('Time left');

  private readonly left = computed(() => Math.max(0, this.until() - this.clock.now()));
  protected readonly fraction = computed(() => Math.min(1, this.left() / this.span()));
  protected readonly text = computed(() => formatLeft(this.left()));
  protected readonly label = computed(() => `${this.what()}: ${this.text()}`);
  protected readonly width = computed(() => `${Math.round(62 + 63 * this.fraction())}%`);
}
