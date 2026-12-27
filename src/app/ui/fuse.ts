import { Component, computed, input } from '@angular/core';

/** The FlashTix motif: a bar that shortens as time or stock runs out. The same value is always given in text. */
@Component({
  selector: 'app-fuse',
  template: `<span [style.transform]="scale()"></span>`,
  styles: `
    :host {
      display: block;
      height: var(--fuse-height);
      overflow: hidden;
      border-radius: 99px;
      background: var(--fuse-track);
    }
    span {
      display: block;
      height: 100%;
      background: var(--fuse-fill);
      transform-origin: left;
      transition: transform 500ms linear;
    }
  `,
  host: { 'aria-hidden': 'true' },
})
export class Fuse {
  /** From 1, full, to 0, gone. */
  readonly left = input.required<number>();
  protected readonly scale = computed(() => `scaleX(${Math.min(1, Math.max(0, this.left()))})`);
}
