import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { Auth } from './core/auth';

describe('App', () => {
  const login = vi.fn();
  const register = vi.fn();
  const status = signal('signed-out');

  beforeEach(() => {
    vi.clearAllMocks();
    status.set('signed-out');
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
            organizerPending: signal(false),
            status,
            login,
            register,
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

  const press = async (label: string) => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const buttons = [...fixture.nativeElement.querySelectorAll('header button')];
    (buttons.find((b) => b.textContent.trim() === label) as HTMLButtonElement).click();
    await fixture.whenStable();
  };

  it('opens the forms from the header and comes back to the same page', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/style-guide?x=1#state=a&code=b');
    await press('Sign in');
    expect(login).toHaveBeenCalledWith('/style-guide?x=1');
    await router.navigateByUrl('/sign-in?next=%2Fbookings');
    await press('Sign up');
    expect(register).toHaveBeenCalledWith('/bookings');
    await router.navigateByUrl('/sign-in?next=https:%2F%2Fexample.com');
    await press('Sign in');
    expect(login).toHaveBeenLastCalledWith('/');
  });

  it('explains when sign-in is not available', async () => {
    status.set('unavailable');
    await press('Sign in');
    expect(login).not.toHaveBeenCalled();
    expect(TestBed.inject(Router).url).toContain('/sign-in');
  });

  it('sends signed-out visitors to sign in, then back', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/checkout/3?tier=VIP&qty=2');
    expect(router.url).toBe('/sign-in?next=%2Fcheckout%2F3%3Ftier%3DVIP%26qty%3D2');
  });
});
