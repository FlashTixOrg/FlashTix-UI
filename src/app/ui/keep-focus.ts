import { afterRenderEffect, DOCUMENT, inject } from '@angular/core';

/**
 * When a step replaces the button that was just used, the browser drops the focus and keyboard users
 * start again from the top. This moves it to the page title, which says what the new step is.
 */
export function keepFocusOn(step: () => unknown): void {
  const document = inject(DOCUMENT);
  let first = true;
  afterRenderEffect(() => {
    step();
    if (!first && (!document.activeElement || document.activeElement === document.body)) {
      document.querySelector<HTMLElement>('main h1')?.focus();
    }
    first = false;
  });
}
