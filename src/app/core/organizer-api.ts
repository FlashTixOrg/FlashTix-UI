import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { environment } from '../../environments/environment';
import { EventCategory, EventDetail, TicketTier } from './models';

export interface OrganizerAccount {
  id: string;
  companyName: string;
  email: string | null;
  status: 'EN_ATTENTE' | 'VALIDE' | 'REFUSE';
  reason: string | null;
}

export interface CategorySales {
  code: string | null;
  name: string | null;
  ticketsSold: number;
  revenue: number;
}

export interface EventSales {
  eventId: number;
  ticketsSold: number;
  reservations: number;
  revenue: number;
  categories?: CategorySales[];
  daily?: { day: string; ticketsSold: number }[];
}

export interface EventDraft {
  title: string;
  description: string;
  category: EventCategory;
  city: string;
  venue: string;
  eventDate: string;
  salesOpenAt: string;
  flashSale: boolean;
  ticketCategories: Omit<TicketTier, 'available'>[];
}

const API = `${environment.gatewayUrl}/api`;

@Service()
export class OrganizerApi {
  private readonly http = inject(HttpClient);

  account() {
    return this.http.get<OrganizerAccount>(`${API}/organizers/me`);
  }

  apply(companyName: string) {
    return this.http.put<OrganizerAccount>(`${API}/organizers/me`, { companyName });
  }

  events() {
    return this.http.get<EventDetail[]>(`${API}/events/mine`);
  }
  sales() {
    return this.http.get<EventSales[]>(`${API}/events/mine/sales`);
  }

  saveDraft(draft: EventDraft, id: number | null) {
    return id === null
      ? this.http.post<EventDetail>(`${API}/events`, draft)
      : this.http.put<EventDetail>(`${API}/events/${id}`, draft);
  }

  savePhoto(id: number, photo: File) {
    const form = new FormData();
    form.append('photo', photo);
    return this.http.put<void>(`${API}/events/${id}/photo`, form);
  }

  removePhoto(id: number) {
    return this.http.delete<void>(`${API}/events/${id}/photo`);
  }

  submitDraft(id: number) {
    return this.http.post<EventDetail>(`${API}/events/${id}/submit`, null);
  }
}
