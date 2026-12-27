import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { Auth } from './core/auth';

describe('App', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: Auth,
          useValue: {
            ready: Promise.resolve(),
            signedIn: signal(false),
            status: signal('signed-out'),
          },
        },
      ],
    });
  });

  it('shows navigation and a way to sign in', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const header: HTMLElement = fixture.nativeElement.querySelector('header');
    expect(header.textContent).toContain('My bookings');
    expect(header.textContent).toContain('Sign in');
  });

  it('sends signed-out visitors to sign in, then back', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/checkout/3?tier=VIP&qty=2');
    expect(router.url).toBe('/sign-in?next=%2Fcheckout%2F3%3Ftier%3DVIP%26qty%3D2');
  });
});
