import { inject, Service } from '@angular/core';
import { expand, EMPTY, map, Observable, reduce, take } from 'rxjs';
import { EventsApi } from './api';
import { EventFilter, EventSummary } from './models';

/**
 * What the home page needs and the backend does not offer yet.
 * Replace the MOCK implementation once real endpoints exist. Callers will not change.
 */
@Service({ factory: () => new MockDiscoveryService() })
export abstract class DiscoveryService {
  /** Events to put forward, best first. */
  abstract featured(): Observable<EventSummary[]>;
  abstract searchByName(name: string, filter: EventFilter): Observable<EventSummary[]>;
  abstract cities(): string[];
}

const MAX_PAGES = 5;

/** MOCK: computed in the browser from real event pages. */
export class MockDiscoveryService extends DiscoveryService {
  private readonly events = inject(EventsApi);

  featured(): Observable<EventSummary[]> {
    return this.events.search({}).pipe(
      map(({ events }) =>
        [...events]
          .filter((e) => e.status !== 'COMPLET')
          .sort((a, b) => Number(b.flashSale) - Number(a.flashSale))
          .slice(0, 3),
      ),
    );
  }

  searchByName(name: string, filter: EventFilter): Observable<EventSummary[]> {
    const wanted = fold(name);
    return this.events.search({ ...filter, page: 0 }).pipe(
      expand((p) =>
        p.page + 1 < p.totalPages ? this.events.search({ ...filter, page: p.page + 1 }) : EMPTY,
      ),
      take(MAX_PAGES),
      reduce(
        (found, p) => [...found, ...p.events.filter((e) => fold(e.title).includes(wanted))],
        [] as EventSummary[],
      ),
    );
  }

  cities(): string[] {
    return [
      'Agadir',
      'Casablanca',
      'Essaouira',
      'Fès',
      'Khénifra',
      'Marrakech',
      'Meknès',
      'Ouarzazate',
      'Oujda',
      'Rabat',
      'Tanger',
      'Tétouan',
    ];
  }
}

export function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}
