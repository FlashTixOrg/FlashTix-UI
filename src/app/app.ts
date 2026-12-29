import { Component, ElementRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, pairwise } from 'rxjs';
import { environment } from '../environments/environment';
import { Auth, localPath } from './core/auth';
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
  private readonly router = inject(Router);
  protected readonly demo = environment.demo;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // Tell screen readers about a new page by focusing its title. Filters keep the focus where it was.
    this.router.events
      .pipe(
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

  /** Straight to the Keycloak form, then back to the current page. */
  protected async enter(form: 'login' | 'register'): Promise<void> {
    // Right after a sign-in, the fragment holds Keycloak's used one-time code.
    const url = this.router.url.split('#')[0];
    const path = localPath(
      url.startsWith('/sign-in') ? this.router.parseUrl(url).queryParams['next'] : url,
    );
    await this.auth.ready;
    if (this.auth.status() === 'unavailable') {
      // That page says what is wrong and offers to try again.
      await this.router.navigate(['/sign-in'], { queryParams: { next: path } });
      return;
    }
    await this.auth[form](path);
  }

  protected searchEvents(event: Event): void {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const query = String(new FormData(form).get('q') ?? '').trim();
    void this.router.navigate(['/'], { queryParams: query ? { q: query } : {} });
  }

  protected skip(event: Event, main: HTMLElement): void {
    event.preventDefault();
    main.focus();
  }
}
