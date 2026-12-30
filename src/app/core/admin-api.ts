import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { catchError, EMPTY, expand, map, Observable, reduce, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { EventsApi } from './api';
import { EventDetail, EventStatus, EventSummary } from './models';
import { EventSales, OrganizerAccount } from './organizer-api';
import { statusOf } from './problem';

export type OrganizerStatus = OrganizerAccount['status'];

/** Tiers and capacity are only known from the administrator endpoint. */
export interface AdminEvent extends Partial<EventDetail> {
  id: number;
  title: string;
  category: EventDetail['category'];
  city: string;
  venue: string;
  eventDate: string;
  salesOpenAt: string;
  flashSale: boolean;
  status: EventStatus;
  organizerName?: string | null;
}

export interface AdminCatalogue {
  events: AdminEvent[];
  /** False when the backend has no administrator list: suspended, ended and cancelled events are missing. */
  complete: boolean;
}

export interface GlobalStats {
  sales: EventSales[];
  expired: { eventId: number; expired: number }[];
}

/** Published, and neither ended nor cancelled. Same rule as EventStatus.ACTIVE in the backend. */
export const ACTIVE: readonly EventStatus[] = ['PUBLIE', 'VENTES_OUVERTES', 'COMPLET', 'SUSPENDU'];
export const VISIBLE: readonly EventStatus[] = ['PUBLIE', 'VENTES_OUVERTES', 'COMPLET'];

const API = `${environment.gatewayUrl}/api`;

@Service()
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly publicEvents = inject(EventsApi);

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

  /** Every submitted event. An older backend answers 400 or 404: the public catalogue stands in. */
  events(): Observable<AdminCatalogue> {
    return this.http.get<AdminEvent[]>(`${API}/events/admin`).pipe(
      map((events) => ({ events, complete: true })),
      catchError((error: unknown) =>
        [400, 404].includes(statusOf(error)) ? this.publicCatalogue() : throwError(() => error),
      ),
    );
  }

  stats(): Observable<GlobalStats> {
    return this.http.get<GlobalStats>(`${API}/events/admin/stats`);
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

  private publicCatalogue(): Observable<AdminCatalogue> {
    return this.publicEvents.search({ page: 0 }).pipe(
      expand((p) =>
        p.page + 1 < p.totalPages ? this.publicEvents.search({ page: p.page + 1 }) : EMPTY,
      ),
      reduce((all, p) => [...all, ...p.events], [] as EventSummary[]),
      map((events) => ({ events, complete: false })),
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
