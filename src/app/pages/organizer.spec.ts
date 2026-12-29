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
          useValue: {
            ready: Promise.resolve(),
            signedIn: () => true,
            isOrganizer: () => true,
            userName: () => 'Sara Amrani',
            userEmail: () => 'sara@example.test',
          },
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
    await Promise.resolve();
    TestBed.tick();

    http.expectOne('/api/events/mine').flush([
      { id: 7, status: 'BROUILLON', title: 'Brouillon privé' },
      {
        id: 9,
        status: 'VENTES_OUVERTES',
        title: 'Concert publié',
        venue: 'Théâtre',
        city: 'Rabat',
        eventDate: '2099-07-01T20:00',
      },
      {
        id: 10,
        status: 'PUBLIE',
        title: 'Festival publié plus tard',
        city: 'Fès',
        eventDate: '2099-07-02T20:00',
      },
      {
        id: 8,
        status: 'EN_ATTENTE',
        title: 'Festival soumis',
        city: 'Rabat',
        eventDate: '2099-06-20T20:00',
      },
    ]);
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.textContent).toContain('Sara Amrani');
    expect(harness.routeNativeElement?.textContent).toContain('sara@example.test');
    expect(
      harness.routeNativeElement?.querySelector('.profile-total strong')?.textContent?.trim(),
    ).toBe('4');
    const drafts = harness.routeNativeElement?.querySelector('.draft-review-list');
    expect(drafts?.textContent).toContain('Brouillon privé');
    expect(drafts?.textContent).not.toContain('Concert publié');
    expect(drafts?.querySelector('a')?.getAttribute('href')).toBe('/organizer/events/7/edit');
    const pending = harness.routeNativeElement?.querySelector('.profile-pending');
    expect(pending?.textContent).toContain('Festival soumis');
    expect(pending?.textContent).not.toContain('Brouillon privé');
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

    expect(button('Actualiser')).toBeUndefined();
    http.verify();
  });
});
