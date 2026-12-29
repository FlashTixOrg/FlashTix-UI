/** Shapes returned by the gateway. Source: docs/api-map.md. */

export const EVENT_CATEGORIES = ['CONCERT', 'MATCH', 'THEATRE', 'FESTIVAL', 'AUTRE'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  CONCERT: 'Concerts',
  MATCH: 'Matches',
  THEATRE: 'Theatre',
  FESTIVAL: 'Festivals',
  AUTRE: 'Other',
};

export type EventStatus =
  | 'BROUILLON'
  | 'EN_ATTENTE'
  | 'PUBLIE'
  | 'VENTES_OUVERTES'
  | 'COMPLET'
  | 'SUSPENDU'
  | 'TERMINE'
  | 'ANNULE';

export interface EventSummary {
  id: number;
  title: string;
  category: EventCategory;
  city: string;
  venue: string;
  /** Local date and time without zone. */
  eventDate: string;
  salesOpenAt: string;
  flashSale: boolean;
  status: EventStatus;
  minPrice: number;
  coverPhotoUrl?: string | null;
}

export interface EventPage {
  events: EventSummary[];
  page: number;
  totalPages: number;
  totalEvents: number;
}

export interface TicketTier {
  code: string;
  name: string;
  price: number;
  capacity: number;
  /** Defined seats for this tier. Empty or absent means general admission. */
  seats?: string[];
  /** Indicative, up to 30 s old. */
  available: number | null;
}

export interface EventDetail extends Omit<EventSummary, 'minPrice'> {
  description: string | null;
  reason: string | null;
  capacity: number;
  price: number | null;
  ticketCategories: TicketTier[];
}

export interface EventFilter {
  city?: string;
  from?: string;
  to?: string;
  category?: EventCategory;
  maxPrice?: number;
  page?: number;
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

export interface BookingResponse {
  id: number;
  eventId: number;
  eventTitle: string;
  eventDate: string | null;
  eventCity: string | null;
  category: string | null;
  categoryName: string | null;
  quantity: number;
  seats: string[];
  totalAmount: number;
  status: BookingStatus;
  refund: 'REQUESTED' | 'DONE' | null;
  ticketUsable: boolean;
  createdAt: string;
  expiresAt: string;
}

/** A booking whose hold deadline has been converted to this device's clock. */
export interface Booking extends BookingResponse {
  deadline: number;
}

export interface CreateBookingRequest {
  eventId: number;
  quantity: number;
  category: string;
  seats: string[];
  entryToken?: string;
}

export interface PaymentResponse {
  bookingId: number;
  payment: 'ACCEPTED' | 'REFUSED';
  amount: number;
}

export interface QueueStatus {
  eventId: number;
  state: 'WAITING' | 'ADMITTED' | 'NOT_IN_QUEUE';
  position?: number;
  estimatedWaitSeconds?: number;
  entryToken?: string;
  tokenExpiresAt?: string;
}

/** Backend rules, see Booking.java. */
export const HOLD_MS = 5 * 60_000;
export const MIN_TIME_TO_PAY_MS = 30_000;
export const MAX_TICKETS = 4;
