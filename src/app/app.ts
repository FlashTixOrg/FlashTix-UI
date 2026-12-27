import { Component, ElementRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, pairwise } from 'rxjs';
import { environment } from '../environments/environment';
import { Auth } from './core/auth';
import { Theme } from './core/theme';
import { Wordmark } from './ui/bits';
import { Icon } from './ui/icon';

@Component({
  imports: [Icon, RouterLink, RouterLinkActive, RouterOutlet, Wordmark],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(Auth);
  protected readonly theme = inject(Theme);
  protected readonly demo = environment.demo;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // Tell screen readers about a new page by focusing its title. Filters keep the focus where it was.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        map((e) => e.urlAfterRedirects.split('?')[0]),
        pairwise(),
        filter(([before, after]) => before !== after),
        takeUntilDestroyed(),
      )
      .subscribe(() =>
        setTimeout(() =>
          host.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }),
        ),
      );
  }

  protected skip(event: Event, main: HTMLElement): void {
    event.preventDefault();
    main.focus();
  }
}
