import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import type Keycloak from 'keycloak-js';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

export type AuthStatus = 'starting' | 'signed-in' | 'signed-out' | 'unavailable';

const START_TIMEOUT = 6_000;

/** Sign-in through Keycloak: authorization code flow with PKCE. Tokens stay in memory. */
@Service()
export class Auth {
  private keycloak: Keycloak | null = null;
  private readonly state = signal<AuthStatus>('starting');
  private readonly claims = signal<Record<string, unknown>>({});

  readonly status = this.state.asReadonly();
  readonly signedIn = computed(() => this.state() === 'signed-in');
  readonly userEmail = computed(() => text(this.claims()['email']));
  readonly userName = computed(() => {
    const claims = this.claims();
    const name = [text(claims['given_name']), text(claims['family_name'])]
      .filter(Boolean)
      .join(' ');
    return text(claims['name']) ?? (name || text(claims['preferred_username']) || 'Account');
  });
  /** Same rule as the backend: realm roles and client roles, any case, with or without ROLE_. */
  readonly isClient = computed(() => rolesOf(this.claims()).includes('CLIENT'));
  readonly isOrganizer = computed(() => rolesOf(this.claims()).includes('ORGANIZER'));
  readonly isAdmin = computed(() => rolesOf(this.claims()).includes('ADMIN'));

  readonly organizerPending = computed(
    () => this.claims()['flashtix_account_type'] === 'organizer' && !this.isOrganizer(),
  );

  /** Resolves once the session check is over, whatever its result. */
  ready: Promise<void> = this.start();

  retry(): Promise<void> {
    this.state.set('starting');
    this.ready = this.start();
    return this.ready;
  }

  async login(returnTo = location.pathname + location.search): Promise<void> {
    await this.ready;
    if (this.state() === 'unavailable') {
      return;
    }
    await this.keycloak?.login({ redirectUri: location.origin + returnTo });
  }

  /** Customer sign-up, on the same Keycloak page as sign-in. */
  async register(returnTo: string): Promise<void> {
    await this.ready;
    if (this.state() === 'unavailable') {
      return;
    }
    await this.keycloak?.register({ redirectUri: location.origin + returnTo });
  }

  async logout(): Promise<void> {
    await this.keycloak?.logout({ redirectUri: `${location.origin}/` });
  }

  /** A token valid for at least 20 s, or null. */
  async token(): Promise<string | null> {
    if (!this.signedIn() || !this.keycloak) {
      return null;
    }
    try {
      await this.keycloak.updateToken(20);
      return this.keycloak.token ?? null;
    } catch {
      this.expire();
      return null;
    }
  }

  expire(): void {
    this.claims.set({});
    this.state.set('signed-out');
  }

  private async start(): Promise<void> {
    try {
      const { url, realm, clientId } = environment.keycloak;
      // keycloak-js redirects blindly, so check first that the server is there.
      const discovery = await fetch(`${url}/realms/${realm}/.well-known/openid-configuration`, {
        signal: AbortSignal.timeout(START_TIMEOUT),
      });
      if (!discovery.ok) {
        throw new Error(`Keycloak answered ${discovery.status}`);
      }
      const { default: KeycloakClient } = await import('keycloak-js');
      const keycloak = new KeycloakClient({ url, realm, clientId });
      const signedIn = await withTimeout(
        keycloak.init({
          onLoad: 'check-sso',
          silentCheckSsoRedirectUri: `${location.origin}/silent-check-sso.html`,
          silentCheckSsoFallback: false,
          checkLoginIframe: false,
          pkceMethod: 'S256',
        }),
      );
      this.keycloak = keycloak;
      this.claims.set(keycloak.tokenParsed ?? {});
      this.state.set(signedIn ? 'signed-in' : 'signed-out');
    } catch {
      this.state.set('unavailable');
    }
  }
}

/** Only paths of this site: anything else would be an open redirect. */
export function localPath(path: string | null | undefined): string {
  return path && /^\/(?![/\\])/.test(path) ? path : '/';
}

function withTimeout<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Keycloak timed out')), START_TIMEOUT);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

export function rolesOf(claims: Record<string, unknown>): string[] {
  const clients = Object.values((claims['resource_access'] ?? {}) as Record<string, unknown>);
  return [claims['realm_access'], ...clients]
    .flatMap((access) => (access as { roles?: unknown[] } | undefined)?.roles ?? [])
    .map((role) =>
      String(role)
        .toUpperCase()
        .replace(/^ROLE_/, ''),
    );
}

/** Adds the token to gateway calls only. An expired token would get a 401 even on public routes. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(`${environment.gatewayUrl}/api/`)) {
    return next(request);
  }
  const auth = inject(Auth);
  return from(auth.token()).pipe(
    switchMap((token) =>
      next(
        token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request,
      ).pipe(
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 401) {
            auth.expire();
          }
          return throwError(() => error);
        }),
      ),
    ),
  );
};

/** Signed-out visitors get the sign-in page, which says why and brings them back afterwards. */
export const signedInGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.ready;
  return (
    auth.signedIn() || router.createUrlTree(['/sign-in'], { queryParams: { next: state.url } })
  );
};

export const organizerGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.ready;
  if (!auth.signedIn()) {
    return router.createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
  }
  return (
    auth.isOrganizer() ||
    router.createUrlTree([auth.organizerPending() ? '/organizer/pending' : '/'])
  );
};

/** Only hides the pages: every service checks the role again. */
export const adminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.ready;
  if (!auth.signedIn()) {
    return router.createUrlTree(['/sign-in'], { queryParams: { next: state.url } });
  }
  return auth.isAdmin() || router.createUrlTree(['/']);
};

export const organizerLandingGuard: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.ready;
  return !auth.organizerPending() || router.createUrlTree(['/organizer/pending']);
};

export const organizerPendingGuard: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.ready;
  return auth.organizerPending() || router.createUrlTree([auth.isOrganizer() ? '/organizer' : '/']);
};
