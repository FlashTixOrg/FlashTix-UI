import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';

describe('Administrator space', () => {
  const isAdmin = signal(true);
  const signedIn = signal(true);
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    isAdmin.set(true);
    signedIn.set(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: Auth,
          useValue: {
            ready: Promise.resolve(),
            signedIn,
            isAdmin,
            organizerPending: () => false,
            status: () => 'signed-out',
          },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
    http = TestBed.inject(HttpTestingController);
  });

  const page = () => harness.routeNativeElement!;
  /** Lets the promise behind a decision finish, then renders. */
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
  };
  const press = async (label: string) => {
    [...page().querySelectorAll('button')]
      .find((b) => (b.getAttribute('aria-label') ?? b.textContent.trim()) === label)!
      .click();
    await settle();
  };
  const refused = { status: 404, statusText: 'Not Found' };
  /** Answers one load of the whole catalogue as the backend does: public list, pending list, then each number. */
  const catalogue = async (all: { id: number; status: string }[]) => {
    const open = ['PUBLIE', 'VENTES_OUVERTES', 'COMPLET'];
    http.expectOne('/api/events?page=0').flush({
      events: all.filter(({ status }) => open.includes(status)),
      page: 0,
      totalPages: 1,
      totalEvents: 0,
    });
    http
      .expectOne('/api/events/pending')
      .flush(all.filter(({ status }) => status === 'EN_ATTENTE'));
    for (let round = 0; round < 12; round++) {
      for (const request of http.match(({ url }) => /^\/api\/events\/\d+$/.test(url))) {
        const found = all.find(({ id }) => request.request.url.endsWith(`/${id}`));
        if (found) request.flush(found);
        else request.flush(null, refused);
      }
    }
    await settle();
  };
  const event = (id: number, more = {}) => ({
    id,
    title: `Concert ${id}`,
    category: 'AUTRE',
    city: 'Nador',
    venue: 'Corniche',
    eventDate: '2099-06-20T20:00:00',
    salesOpenAt: '2099-06-01T20:00:00',
    flashSale: false,
    status: 'VENTES_OUVERTES',
    reason: null,
    capacity: 100,
    ticketCategories: [{ code: 'STD', name: 'Standard', price: 100, capacity: 100 }],
    ...more,
  });

  it('is closed to other accounts', async () => {
    isAdmin.set(false);
    await harness.navigateByUrl('/admin/events');
    expect(TestBed.inject(Router).url).toBe('/');
    signedIn.set(false);
    await harness.navigateByUrl('/admin');
    expect(TestBed.inject(Router).url).toBe('/sign-in?next=%2Fadmin');
  });

  it('approves an organizer, and refuses another only with a reason', async () => {
    await harness.navigateByUrl('/admin/organizers');
    http.expectOne('/api/organizers?status=EN_ATTENTE').flush([
      { id: 'a', companyName: 'Atlas', email: 'a@x.ma', status: 'EN_ATTENTE', reason: null },
      { id: 'b', companyName: 'Rif', email: null, status: 'EN_ATTENTE', reason: null },
    ]);
    await settle();
    await press('Valider Atlas');
    http.expectOne({ method: 'POST', url: '/api/organizers/a/approve' }).flush({ id: 'a' });
    await settle();
    expect(page().textContent).toContain('« Atlas » est validé');
    expect(page().querySelectorAll('li.card')).toHaveLength(1);

    await press('Refuser Rif');
    await press('Confirmer le refus');
    expect(page().textContent).toContain('Indiquez un motif.');
    page().querySelector('textarea')!.value = '  Société inconnue ';
    await press('Confirmer le refus');
    const request = http.expectOne({ method: 'POST', url: '/api/organizers/b/reject' });
    expect(request.request.body).toEqual({ reason: 'Société inconnue' });
    request.flush({ id: 'b' });
    await settle();
    expect(page().textContent).toContain('Aucune demande à traiter.');
    http.verify();
  });

  it('publishes a submitted event after confirmation and shows why the backend refuses', async () => {
    await harness.navigateByUrl('/admin/validation');
    http.expectOne('/api/events/pending').flush([event(7, { status: 'EN_ATTENTE' })]);
    await settle();

    await press('Valider Concert 7');
    http.expectNone('/api/events/7/approve');
    await press('Publier');
    http
      .expectOne('/api/events/7/approve')
      .flush(
        { detail: 'Inventory est indisponible, réessayez' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    await settle();
    expect(page().querySelector('[role=alert]')?.textContent).toContain('Inventory');
    await press('Publier');
    http.expectOne('/api/events/7/approve').flush(event(7, { status: 'PUBLIE' }));
    await settle();
    expect(page().textContent).toContain('« Concert 7 » est publié');
    expect(page().textContent).toContain('Rien à valider');
    http.verify();
  });

  it('suspends, resumes and cancels, offering only what each status allows', async () => {
    await harness.navigateByUrl('/admin/events');
    await catalogue([event(1), event(2, { status: 'ANNULE' })]);
    expect(page().querySelector('[aria-label="Annuler Concert 2"]')).toBeNull();

    await press('Suspendre Concert 1');
    page().querySelector('textarea')!.value = 'Signalement';
    await press('Suspendre');
    const suspend = http.expectOne('/api/events/1/suspend');
    expect(suspend.request.body).toEqual({ reason: 'Signalement' });
    suspend.flush(event(1, { status: 'SUSPENDU', reason: 'Signalement' }));
    await settle();
    expect(page().querySelector('.reason')?.textContent).toBe('Signalement');

    await press('Reprendre Concert 1');
    await press('Reprendre');
    http.expectOne('/api/events/1/resume').flush(event(1));
    await settle();

    await press('Annuler Concert 1');
    http.expectNone('/api/events/1/cancel');
    await press('Annuler l’événement');
    http
      .expectOne('/api/events/1/cancel')
      .flush({ detail: 'Déjà terminé' }, { status: 409, statusText: 'Conflict' });
    // The list reloads, so the page is not stable until that request is answered.
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
    await catalogue([event(1, { status: 'TERMINE' })]);
    expect(page().textContent).toContain('Déjà terminé');
    expect(page().querySelector('[aria-label="Annuler Concert 1"]')).toBeNull();
    http.verify();
  });

  it('finds events that no list returns, and leaves drafts out', async () => {
    await harness.navigateByUrl('/admin/events');
    await catalogue([
      event(1, { status: 'SUSPENDU', reason: 'Signalement' }),
      event(3),
      event(4, { status: 'BROUILLON', title: 'Privé' }),
      event(9, { status: 'ANNULE' }),
      event(15, { status: 'TERMINE' }),
    ]);
    expect([...page().querySelectorAll('li.card h2')].map((h) => h.textContent)).toEqual([
      'Concert 1',
      'Concert 3',
      'Concert 9',
      'Concert 15',
    ]);
    expect(page().querySelector('[aria-label="Reprendre Concert 1"]')).not.toBeNull();
    http.verify();
  });

  it('reports a failure instead of showing a short list', async () => {
    await harness.navigateByUrl('/admin/events');
    http
      .expectOne('/api/events?page=0')
      .flush({ events: [event(1)], page: 0, totalPages: 1, totalEvents: 1 });
    http.expectOne('/api/events/pending').flush([]);
    http.expectOne('/api/events/1').flush(null, { status: 503, statusText: 'Unavailable' });
    await settle();
    expect(page().textContent).toContain('Chargement impossible');
    expect(page().querySelectorAll('li.card')).toHaveLength(0);
  });

  it('derives the global figures from the seats left', async () => {
    const tiers = (available: number | null, price = 100, capacity = 100) => ({
      ticketCategories: [{ code: 'STD', name: 'Standard', price, capacity, available }],
    });
    await harness.navigateByUrl('/admin');
    http.expectOne('/api/organizers?status=EN_ATTENTE').flush([{ id: 'a' }]);
    await catalogue([
      event(1, tiers(60)),
      event(2, { status: 'SUSPENDU', ...tiers(90, 50) }),
      event(3, { status: 'ANNULE', ...tiers(10) }),
      event(4, { status: 'EN_ATTENTE', ...tiers(null) }),
      event(5, { status: 'BROUILLON', ...tiers(null) }),
    ]);
    const figures = [...page().querySelectorAll('.figures dt')].map((dt) => [
      dt.textContent,
      dt.nextElementSibling!.textContent.replace(/\s/g, ' '),
    ]);
    expect(figures).toEqual([
      ['Événements actifs', '2'],
      ['Places prises', '50'],
      ['Valeur des places prises', '4 500 MAD'],
      ['Taux de remplissage', '25 %'],
      ['Commandes expirées', 'Non disponible'],
    ]);
    const todo = page().querySelector('.todo')!.textContent;
    expect(todo).toMatch(/1\s*compte\s+organisateur/);
    expect(todo).toMatch(/1\s*événement\s+à valider/);
    http.verify();
  });
});
