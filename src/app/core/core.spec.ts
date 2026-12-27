import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { saleBadge } from '../ui/event-card';
import { formatLeft } from '../ui/format';
import { BookingsApi, EventsApi } from './api';
import { rolesOf } from './auth';
import { MockArtworkService } from './artwork';
import { DiscoveryService } from './discovery';
import { EventPage, EventSummary } from './models';
import { describeError } from './problem';

describe('API clients', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends only the filters that are set', () => {
    TestBed.inject(EventsApi).search({ city: 'Rabat', from: undefined, page: 0 }).subscribe();
    http.expectOne('/api/events?city=Rabat&page=0').flush({});
  });

  it('pays with the Idempotency-Key header', () => {
    TestBed.inject(BookingsApi).pay(7, 'key-1').subscribe();
    const { request } = http.expectOne('/api/bookings/7/pay');
    expect(request.method).toBe('POST');
    expect(request.headers.get('Idempotency-Key')).toBe('key-1');
  });

  it('searches names across real pages, ignoring accents', () => {
    let found: EventSummary[] = [];
    TestBed.inject(DiscoveryService)
      .searchByName('fete', { city: 'Rabat' })
      .subscribe((e) => (found = e));
    const page = (n: number, title: string) =>
      ({ events: [{ title }], page: n, totalPages: 2, totalEvents: 2 }) as EventPage;
    http.expectOne('/api/events?city=Rabat&page=0').flush(page(0, 'La Fête du lac'));
    http.expectOne('/api/events?city=Rabat&page=1').flush(page(1, 'Derby'));
    expect(found.map((e) => e.title)).toEqual(['La Fête du lac']);
  });
});

describe('describeError', () => {
  const answer = (status: number, detail?: string) =>
    describeError(new HttpErrorResponse({ status, error: { detail } }));

  it('tells apart conflicts that share a status', () => {
    expect(answer(409, 'Maximum 4 billets par client et par événement')).toContain('at most 4');
    expect(answer(409, 'Place déjà prise, choisissez-en une autre')).toContain('just gone');
  });

  it('never shows an unknown backend sentence', () => {
    expect(answer(409, 'Autre chose')).not.toContain('Autre');
  });
});

describe('display rules', () => {
  const at = Date.parse('2026-06-20T10:00:00' + environment.backendUtcOffset);
  const badge = (status: EventSummary['status'], flashSale = false) =>
    saleBadge({ status, flashSale, salesOpenAt: '2026-06-20T12:00:00' }, at).text;

  it('derives urgency from facts only', () => {
    expect(badge('PUBLIE')).toBe('Opens in 2:00:00');
    expect(badge('COMPLET', true)).toBe('Sold out');
    expect(badge('VENTES_OUVERTES', true)).toBe('Flash sale on now');
    expect(badge('VENTES_OUVERTES')).toBe('On sale');
  });

  it('formats time left', () => {
    expect([65_000, 0, 3_700_000, 3 * 86_400_000].map(formatLeft)).toEqual([
      '1:05',
      '0:00',
      '1:01:40',
      '3 days',
    ]);
  });

  it('reads roles like the backend does', () => {
    const claims = {
      realm_access: { roles: ['ROLE_client'] },
      resource_access: { app: { roles: ['admin'] } },
    };
    expect(rolesOf(claims)).toEqual(['CLIENT', 'ADMIN']);
  });
});

describe('ArtworkService', () => {
  const artwork = new MockArtworkService();

  it('finds a photo by category and city, whatever the accents and case', () => {
    expect(artwork.photoFor('FESTIVAL', 'Fès')?.src).toBe('photos/fes-festival.webp');
    expect(artwork.photoFor('FESTIVAL', 'FES')?.src).toBe('photos/fes-festival.webp');
  });

  it('leaves the generated poster in place when nothing fits', () => {
    expect(artwork.photoFor('MATCH', 'Fès')).toBeNull();
    expect(artwork.photoFor('MATCH', undefined)).toBeNull();
  });
});
