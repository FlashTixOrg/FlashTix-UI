import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import {
  catchError,
  EMPTY,
  expand,
  forkJoin,
  from,
  map,
  mergeMap,
  Observable,
  of,
  reduce,
  switchMap,
  throwError,
  toArray,
} from 'rxjs';
import { environment } from '../../environments/environment';
import { EventsApi } from './api';
import { EventDetail, EventStatus, EventSummary } from './models';
import { OrganizerAccount } from './organizer-api';
import { statusOf } from './problem';

export type OrganizerStatus = OrganizerAccount['status'];

/** Capacity and tiers are missing for an event that is only known from the public list. */
export type AdminEvent = EventSummary & Partial<EventDetail>;

export interface AdminCatalogue {
  events: AdminEvent[];
  /** False when the oldest events were not read, see MAX_READ. */
  complete: boolean;
}

/** The backend has no list of suspended, ended or cancelled events, but an administrator may open any event. */
const MAX_READ = 500;
/** Numbers read past the last known event, until a whole batch is empty. */
const BATCH = 10;

/** Published, and neither ended nor cancelled. Same rule as EventStatus.ACTIVE in the backend. */
export const ACTIVE: readonly EventStatus[] = ['PUBLIE', 'VENTES_OUVERTES', 'COMPLET', 'SUSPENDU'];
export const VISIBLE: readonly EventStatus[] = ['PUBLIE', 'VENTES_OUVERTES', 'COMPLET'];

export interface Seats {
  taken: number;
  capacity: number;
  value: number;
}

/**
 * Seats that are no longer free, from the stock the backend publishes. It includes seats held for five
 * minutes by an unpaid order, and lags up to 30 s. Null when no stock exists: not published, or cancelled.
 */
export function seatsOf(event: AdminEvent): Seats | null {
  const tiers = event.ticketCategories ?? [];
  if (event.status === 'ANNULE' || !tiers.length || tiers.some((t) => t.available === null)) {
    return null;
  }
  return tiers.reduce(
    (sum, { capacity, available, price }) => {
      const taken = capacity - available!;
      return {
        taken: sum.taken + taken,
        capacity: sum.capacity + capacity,
        value: sum.value + taken * price,
      };
    },
    { taken: 0, capacity: 0, value: 0 },
  );
}

const API = `${environment.gatewayUrl}/api`;

@Service()
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly catalogue = inject(EventsApi);

  organizers(status: OrganizerStatus): Observable<OrganizerAccount[]> {
    return this.http.get<OrganizerAccount[]>(`${API}/organizers`, { params: { status } });
  }

  approveOrganizer(id: string): Observable<OrganizerAccount> {
    return this.http.post<OrganizerAccount>(
      `${API}/organizers/${encodeURIComponent(id)}/approve`,
      null,
    );
  }

  rejectOrganizer(id: string, reason: string): Observable<OrganizerAccount> {
    return this.http.post<OrganizerAccount>(`${API}/organizers/${encodeURIComponent(id)}/reject`, {
      reason,
    });
  }

  pending(): Observable<EventDetail[]> {
    return this.http.get<EventDetail[]>(`${API}/events/pending`);
  }

  /**
   * Every submitted event, found by reading event numbers one by one, newest first beyond MAX_READ.
   * Drafts are left out: they stay private until they are submitted.
   */
  events(): Observable<AdminCatalogue> {
    return forkJoin([this.publicEvents(), this.pending()]).pipe(
      switchMap(([listed, pending]) => {
        const known: AdminEvent[] = [...listed, ...pending.map((e) => ({ ...e, minPrice: 0 }))];
        const last = Math.max(0, ...known.map(({ id }) => id));
        const first = Math.max(1, last - MAX_READ + 1);
        const numbers = Array.from({ length: last - first + 1 }, (_, i) => first + i);
        return forkJoin([this.read(numbers), this.readAfter(last)]).pipe(
          map(([found, newer]) => {
            const all = new Map(known.map((event) => [event.id, event]));
            for (const event of [...found, ...newer]) {
              all.set(event.id, { ...event, minPrice: 0 });
            }
            return {
              events: [...all.values()]
                .filter(({ status }) => status !== 'BROUILLON')
                .sort((a, b) => a.eventDate.localeCompare(b.eventDate) || a.id - b.id),
              complete: first === 1,
            };
          }),
        );
      }),
    );
  }

  approve(id: number): Observable<EventDetail> {
    return this.decide(id, 'approve');
  }

  reject(id: number, reason: string): Observable<EventDetail> {
    return this.decide(id, 'reject', reason);
  }

  suspend(id: number, reason: string): Observable<EventDetail> {
    return this.decide(id, 'suspend', reason);
  }

  resume(id: number): Observable<EventDetail> {
    return this.decide(id, 'resume');
  }

  cancel(id: number): Observable<EventDetail> {
    return this.decide(id, 'cancel');
  }

  private decide(id: number, action: string, reason?: string): Observable<EventDetail> {
    return this.http.post<EventDetail>(
      `${API}/events/${id}/${action}`,
      reason === undefined ? null : { reason },
    );
  }

  private publicEvents(): Observable<EventSummary[]> {
    return this.catalogue.search({ page: 0 }).pipe(
      expand((p) =>
        p.page + 1 < p.totalPages ? this.catalogue.search({ page: p.page + 1 }) : EMPTY,
      ),
      reduce((all, p) => [...all, ...p.events], [] as EventSummary[]),
    );
  }

  /** An unknown number answers 404 and is skipped. Any other error fails the list, so it is never silently short. */
  private read(ids: number[]): Observable<EventDetail[]> {
    return from(ids).pipe(
      mergeMap(
        (id) =>
          this.catalogue
            .find(id)
            .pipe(
              catchError((error: unknown) =>
                statusOf(error) === 404 ? EMPTY : throwError(() => error),
              ),
            ),
        6,
      ),
      toArray(),
    );
  }

  private readAfter(last: number): Observable<EventDetail[]> {
    return this.read(Array.from({ length: BATCH }, (_, i) => last + 1 + i)).pipe(
      switchMap((found) =>
        found.length
          ? this.readAfter(last + BATCH).pipe(map((next) => [...found, ...next]))
          : of(found),
      ),
    );
  }
}

/** The backend explains refusals in French, which is the language of this space. */
export function adminError(thrown: unknown): string {
  const status = statusOf(thrown);
  const error = thrown instanceof Error && thrown.cause ? thrown.cause : thrown;
  const detail: unknown = error instanceof HttpErrorResponse ? error.error?.detail : undefined;
  if (typeof detail === 'string' && detail && [400, 403, 404, 409, 503].includes(status)) {
    return detail;
  }
  switch (status) {
    case 401:
      return 'Votre session a expiré. Reconnectez-vous pour continuer.';
    case 403:
      return 'Ce compte ne dispose pas des droits administrateur.';
    case 404:
      return 'Cet élément est introuvable.';
    case 409:
      return 'La situation a changé entre-temps. La liste a été actualisée.';
    default:
      return 'Le service est indisponible. Réessayez dans un instant.';
  }
}
