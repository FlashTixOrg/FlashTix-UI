import { Component, computed, input } from '@angular/core';
import { EventCategory } from '../core/models';

/**
 * Generated artwork, because the backend stores no image. Each category has its own figure
 * and the event id varies it, so an event always gets the same poster.
 */
@Component({
  selector: 'app-poster',
  template: `
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      [class]="'tone-' + tone()"
    >
      <rect class="ground" width="400" height="300" />
      <g [attr.transform]="turn()">
        @switch (category()) {
          @case ('CONCERT') {
            @for (r of [250, 200, 150, 100, 50]; track r; let i = $index) {
              <circle
                [class]="i % 2 ? 'ground' : 'figure'"
                [attr.cx]="cx()"
                cy="300"
                [attr.r]="r"
              />
            }
          }
          @case ('MATCH') {
            <path class="figure" d="M0 0h200v300H0z" />
            <circle class="accent" cx="200" cy="150" [attr.r]="60 + seed() * 6" />
            <path class="ground" d="M194 0h12v300h-12z" />
            <path class="ground" d="M0 90h60v120H0z" />
            <path class="figure" d="M340 90h60v120h-60z" />
          }
          @case ('THEATRE') {
            @for (x of [0, 1, 2, 3, 4, 5]; track x) {
              <path [class]="x % 2 ? 'accent' : 'figure'" [attr.d]="fold(x)" />
            }
          }
          @case ('FESTIVAL') {
            @for (x of [0, 1, 2, 3, 4]; track x) {
              <path [class]="x % 2 ? 'accent' : 'figure'" [attr.d]="flag(x, 0)" />
              <path [class]="x % 2 ? 'figure' : 'accent'" [attr.d]="flag(x, 150)" />
            }
          }
          @default {
            <path class="figure" d="M60 70h280v55a25 25 0 0 0 0 50v55H60v-55a25 25 0 0 0 0-50z" />
            <path class="accent" [attr.d]="'M' + (180 + seed() * 14) + ' 70h26v160h-26z'" />
          }
        }
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      overflow: hidden;
      aspect-ratio: 4 / 3;
      border-radius: var(--radius-control);
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .tone-0 {
      --g: var(--blue-600);
      --f: var(--lemon-400);
      --a: var(--blue-300);
    }
    .tone-1 {
      --g: var(--lemon-400);
      --f: var(--blue-600);
      --a: var(--coral-600);
    }
    .tone-2 {
      --g: var(--night-700);
      --f: var(--blue-300);
      --a: var(--lemon-400);
    }
    .tone-3 {
      --g: var(--blue-300);
      --f: var(--night-900);
      --a: var(--white);
    }
    .ground {
      fill: var(--g);
    }
    .figure {
      fill: var(--f);
    }
    .accent {
      fill: var(--a);
    }
  `,
})
export class Poster {
  readonly category = input.required<EventCategory>();
  readonly eventId = input.required<number>();

  protected readonly tone = computed(() => this.eventId() % 4);
  protected readonly seed = computed(() => (this.eventId() * 7) % 10);
  protected readonly cx = computed(() => 80 + this.seed() * 27);
  /** Matches keep their pitch straight; other figures may be mirrored. */
  protected readonly turn = computed(() =>
    this.seed() % 2 && this.category() !== 'MATCH' ? 'matrix(-1 0 0 1 400 0)' : null,
  );

  protected fold(i: number): string {
    const x = i * 70;
    const sway = 20 + this.seed() * 5;
    return `M${x} 0h40q${sway} 150 0 300h-40q${sway} -150 0 -300z`;
  }

  protected flag(i: number, y: number): string {
    return `M${i * 80} ${y}h80l-${10 + this.seed() * 6} 120z`;
  }
}
