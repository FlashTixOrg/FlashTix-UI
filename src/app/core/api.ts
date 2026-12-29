import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { holdDeadline } from './hold-clock';
import {
  Booking,
  BookingResponse,
  CreateBookingRequest,
  EventDetail,
  EventFilter,
  EventPage,
  EventSummary,
  PaymentResponse,
  QueueStatus,
} from './models';

const API = `${environment.gatewayUrl}/api`;

@Service()
export class EventsApi {
  private readonly http = inject(HttpClient);

  search(filter: EventFilter): Observable<EventPage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filter)) {
      if (value !== undefined && value !== '') {
        params = params.set(key, value);
      }
    }
    return this.http.get<EventPage>(`${API}/events`, { params });
  }

  featured(): Observable<EventSummary[]> {
    return this.http.get<EventSummary[]>(`${API}/events/featured`);
  }

  find(id: number): Observable<EventDetail> {
    return this.http.get<EventDetail>(`${API}/events/${id}`);
  }
}

/** Waiting room. Only flash sales need it. */
@Service()
export class QueueApi {
  private readonly http = inject(HttpClient);

  join(eventId: number): Observable<QueueStatus> {
    return this.http.post<QueueStatus>(`${API}/queue/${eventId}/join`, null);
  }

  status(eventId: number): Observable<QueueStatus> {
    return this.http.get<QueueStatus>(`${API}/queue/${eventId}/status`);
  }

  leave(eventId: number): Observable<void> {
    return this.http.delete<void>(`${API}/queue/${eventId}`);
  }
}

@Service()
export class BookingsApi {
  private readonly http = inject(HttpClient);

  create(request: CreateBookingRequest): Observable<Booking> {
    return this.http
      .post<BookingResponse>(`${API}/bookings`, request, { observe: 'response' })
      .pipe(map((r) => withDeadline(r.body!, r)));
  }

  mine(): Observable<Booking[]> {
    return this.http
      .get<BookingResponse[]>(`${API}/bookings/me`, { observe: 'response' })
      .pipe(map((r) => r.body!.map((b) => withDeadline(b, r))));
  }

  find(id: number): Observable<Booking> {
    return this.http
      .get<BookingResponse>(`${API}/bookings/${id}`, { observe: 'response' })
      .pipe(map((r) => withDeadline(r.body!, r)));
  }

  ticketQr(id: number, number: number): Observable<ArrayBuffer> {
    return this.http.get(`${API}/bookings/${id}/tickets/${number}/qr`, {
      responseType: 'arraybuffer',
    });
  }

  cancel(id: number): Observable<Booking> {
    return this.http
      .post<BookingResponse>(`${API}/bookings/${id}/cancel`, null, { observe: 'response' })
      .pipe(map((r) => withDeadline(r.body!, r)));
  }

  pay(id: number, idempotencyKey: string): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(`${API}/bookings/${id}/pay`, null, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }
}

function withDeadline(booking: BookingResponse, response: HttpResponse<unknown>): Booking {
  const date = Date.parse(response.headers.get('Date') ?? '');
  const deviceNow = Date.now();
  const serverNow = Number.isNaN(date) ? deviceNow : date;
  return { ...booking, deadline: holdDeadline(booking.expiresAt, serverNow, deviceNow) };
}
