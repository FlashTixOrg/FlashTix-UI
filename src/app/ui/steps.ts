import { Component, input } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'app-steps',
  imports: [Icon],
  template: `
    <ol aria-label="Booking steps">
      @for (step of steps; track step; let i = $index) {
        <li
          [attr.aria-current]="i + 1 === current() ? 'step' : null"
          [class.done]="i + 1 < current()"
        >
          @if (i + 1 < current()) {
            <app-icon name="check" /><span class="sr-only">Done: </span>
          } @else {
            <span class="num">{{ i + 1 }}</span>
          }
          {{ step }}
        </li>
      }
    </ol>
  `,
  styles: `
    ol {
      display: flex;
      gap: var(--space-5);
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding-bottom: var(--space-1);
      border-bottom: 3px solid transparent;
      color: var(--text-muted);
    }
    li[aria-current] {
      border-color: var(--action);
      color: var(--text);
      font-weight: 700;
    }
  `,
})
export class Steps {
  readonly current = input.required<number>();
  protected readonly steps = ['Reserve', 'Pay', 'Confirmed'];
}
