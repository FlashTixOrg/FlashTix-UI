import { DOCUMENT, inject, Service, signal } from '@angular/core';

/** index.html sets the first theme before paint. This only switches it. */
@Service()
export class Theme {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly current = signal(this.root.dataset['theme'] === 'dark' ? 'dark' : 'light');
  readonly name = this.current.asReadonly();

  toggle(): void {
    const next = this.current() === 'dark' ? 'light' : 'dark';
    this.root.dataset['theme'] = next;
    this.current.set(next);
    try {
      localStorage.setItem('flashtix.theme', next);
    } catch {
      // Not remembered, still applied.
    }
  }
}
