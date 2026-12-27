import { Component, computed, input } from '@angular/core';

/** FlashTix icons: 24 px grid, 2 px stroke, square ends. Always decorative, so pair them with text. */
export const ICONS = {
  alert: 'M12 3 2 20h20L12 3zM12 10v4M12 17v.5',
  bolt: 'M14 2 5 13h6l-1 9 9-12h-6l1-8z',
  calendar: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5',
  check: 'M4 12.5 9.5 18 20 6.5',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.5 2.5',
  close: 'M5 5l14 14M19 5 5 19',
  left: 'M15 4l-8 8 8 8',
  minus: 'M5 12h14',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
  pin: 'M12 22s7-7 7-12.5a7 7 0 0 0-14 0C5 15 12 22 12 22zM12 7.5v4',
  plus: 'M5 12h14M12 5v14',
  queue: 'M4 5h16M4 10h11M4 15h7M4 20h3',
  refund: 'M4 9h11a5 5 0 0 1 0 10H8M8 4 4 9l4 5',
  right: 'M9 4l8 8-8 8',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
  ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6zM14 9v6',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.5-6 8-6s8 2 8 6',
} as const;
export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  template: `<svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="path()" /></svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      width: 1.25em;
      height: 1.25em;
    }
    svg {
      width: 100%;
      height: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linejoin: miter;
    }
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly path = computed(() => ICONS[this.name()]);
}
