import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { Auth } from '../core/auth';
import { EventDraftPage } from './event-draft';
import { OrganizerPage } from './organizer';

describe('Organizer workspace', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: Auth,
          useValue: { ready: Promise.resolve(), signedIn: () => true, isOrganizer: () => true },
        },
      ],
    });
  });

  it('lets a first-time organizer submit a validation request', async () => {
    const harness = await RouterTestingHarness.create();
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/organizer', OrganizerPage);
    http.expectOne('/api/organizers/me').flush(null, { status: 404, statusText: 'Not Found' });
    await harness.fixture.whenStable();

    const input: HTMLInputElement = harness.routeNativeElement!.querySelector('#company-name')!;
    input.value = '  Atlas Events  ';
    input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const request = http.expectOne({ method: 'PUT', url: '/api/organizers/me' });
    expect(request.request.body).toEqual({ companyName: 'Atlas Events' });
    request.flush({ companyName: 'Atlas Events', status: 'EN_ATTENTE' });
    await harness.fixture.whenStable();

    expect(harness.routeNativeElement?.textContent).toContain('En attente de validation');
    expect(harness.routeNativeElement?.querySelector('#company-name')).toBeNull();
    http.verify();
  });

  it('creates a draft with ticket tiers and reloads the organizer event list', async () => {
    const harness = await RouterTestingHarness.create();
    const http = TestBed.inject(HttpTestingController);
    await harness.navigateByUrl('/organizer/events/new', EventDraftPage);
    http.expectOne('/api/organizers/me').flush({ status: 'VALIDE' });
    await harness.fixture.whenStable();

    const page = harness.routeNativeElement!;
    for (const [id, value] of Object.entries({
      'draft-title': 'Festival Atlas',
      'draft-city': 'Rabat',
      'draft-venue': 'Théâtre',
      'draft-event-date': '2099-06-12T20:00',
      'draft-open-date': '2099-06-12T18:00',
      'tier-capacity-0': '1000',
    })) {
      const input = page.querySelector<HTMLInputElement | HTMLTextAreaElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    page.querySelector<HTMLInputElement>('#tier-numbered-0')!.click();
    page
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const request = http.expectOne({ method: 'POST', url: '/api/events' });
    expect(request.request.body).toMatchObject({
      title: 'Festival Atlas',
      eventDate: '2099-06-12T20:00',
      ticketCategories: [{ code: 'STANDARD', name: 'Standard', price: 150, capacity: 1000 }],
    });
    const seats: string[] = request.request.body.ticketCategories[0].seats;
    expect(seats).toHaveLength(1000);
    expect(new Set(seats).size).toBe(1000);
    expect(seats[0]).toBe('STANDARD-1');
    expect(seats.at(-1)).toBe('STANDARD-1000');
    request.flush({ id: 7, status: 'BROUILLON' }, { status: 201, statusText: 'Created' });

    const router = TestBed.inject(Router);
    await firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    harness.fixture.detectChanges();
    http.expectOne('/api/organizers/me').flush({ status: 'VALIDE' });
    http.expectOne('/api/events/mine').flush([]);
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.textContent).toContain('Brouillon enregistré.');
    http.verify();
  });

  it('submits only after confirmation and restores draft actions after a refusal', async () => {
    const harness = await RouterTestingHarness.create();
    const http = TestBed.inject(HttpTestingController);
    const draft = {
      id: 7,
      title: 'Festival Atlas',
      category: 'FESTIVAL',
      city: 'Rabat',
      venue: 'Théâtre',
      eventDate: '2099-06-12T20:00',
      salesOpenAt: '2099-06-12T18:00',
      ticketCategories: [],
      status: 'BROUILLON',
    };
    await harness.navigateByUrl('/organizer/events', OrganizerPage);
    http.expectOne('/api/organizers/me').flush({ status: 'VALIDE' });
    http.expectOne('/api/events/mine').flush([draft]);
    await harness.fixture.whenStable();

    const page = harness.routeNativeElement!;
    const button = (label: string) =>
      [...page.querySelectorAll('button')].find((control) => control.textContent.trim() === label);
    button('Soumettre à validation')!.click();
    await harness.fixture.whenStable();
    http.expectNone('/api/events/7/submit');

    button('Confirmer l’envoi')!.click();
    const request = http.expectOne({ method: 'POST', url: '/api/events/7/submit' });
    request.flush({ ...draft, status: 'EN_ATTENTE' });
    await harness.fixture.whenStable();
    expect(page.textContent).toContain('« Festival Atlas » a été soumis à validation.');
    expect(page.textContent).toContain('En attente de validation');
    expect(button('Soumettre à validation')).toBeUndefined();

    button('Actualiser')!.click();
    TestBed.tick();
    http.expectOne('/api/organizers/me').flush({ status: 'VALIDE' });
    http.expectOne('/api/events/mine').flush([{ ...draft, reason: 'Préciser le lieu' }]);
    await harness.fixture.whenStable();
    expect(page.textContent).toContain('Préciser le lieu');
    expect(button('Soumettre à validation')).toBeDefined();
    http.verify();
  });
});
