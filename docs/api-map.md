# FlashTix API map

Extracted from the controllers, DTOs and security configs of the backend repo, branch `dev` (`34e1d79`).
All public traffic goes through the API gateway (`api-gateway`, port 8080 in development).

- **Auth**: Keycloak realm `flashtix`, public client `flashtix-frontend`. `Authorization: Bearer <access_token>`.
  Roles are read from `realm_access.roles` and `resource_access.*.roles`.
- **Errors**: RFC 9457 `ProblemDetail`. The readable text is in `detail`, in French. Catalog validation errors add `errors: { field: message }`.
- **Dates**: `LocalDateTime` without zone (`2026-06-20T20:00:00`), except the waiting room, which sends UTC instants.

## 1. Endpoints the client prototype uses

| # | Method | Path | Role | Request | Response | Screen |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | GET | `/api/events` | public | query: `city`, `from`, `to` (ISO dates), `category`, `minPrice`, `maxPrice`, `page` (0-based, 12 per page) | `EventPage` | Home |
| 2 | GET | `/api/events/{id}` | public | none | `EventDetail` | Event, Checkout |
| 3 | POST | `/api/queue/{eventId}/join` | CLIENT | none | `QueueStatusResponse` | Checkout, flash sales only |
| 4 | GET | `/api/queue/{eventId}/status` | CLIENT | none, poll every 3 s | `QueueStatusResponse` | Checkout, flash sales only |
| 5 | DELETE | `/api/queue/{eventId}` | CLIENT | none | 204 | Checkout, leave the queue |
| 6 | POST | `/api/bookings` | CLIENT | `CreateBookingRequest` | 201 `BookingResponse` | Checkout, reserve |
| 7 | GET | `/api/bookings/me` | CLIENT | none | `BookingResponse[]`, newest first | My bookings |
| 8 | GET | `/api/bookings/{id}` | CLIENT | none | `BookingResponse` | Booking, hold and result |
| 9 | POST | `/api/bookings/{id}/cancel` | CLIENT | none | `BookingResponse` | Booking |
| 10 | POST | `/api/bookings/{id}/pay` | CLIENT | **header `Idempotency-Key`** (required, 1 to 100 chars), no body | `PaymentResponse` | Booking, test payment |

### DTOs

```ts
EventPage       { events: EventSummary[]; page; totalPages; totalEvents }
EventSummary    { id; title; category; city; venue; eventDate; salesOpenAt; flashSale; status; minPrice }
EventDetail     { id; title; description; category; city; venue; eventDate; salesOpenAt; flashSale; status;
                  reason; capacity; price /* null when tiers differ */;
                  ticketCategories: { code; name; price; capacity; available /* nullable, up to 30 s old */ }[] }
EventCategory   CONCERT | MATCH | THEATRE | FESTIVAL | AUTRE
EventStatus     BROUILLON | EN_ATTENTE | PUBLIE | VENTES_OUVERTES | COMPLET | SUSPENDU | TERMINE | ANNULE
                // public: PUBLIE, VENTES_OUVERTES, COMPLET

CreateBookingRequest { eventId; quantity /* 1..4 */; category /* tier code */; seats /* [] = general admission */;
                       entryToken /* flash sales */ }
BookingResponse { id; eventId; eventTitle; eventDate; eventCity; category; categoryName; quantity; seats;
                  totalAmount; status; refund /* null | REQUESTED | DONE */; ticketUsable; createdAt; expiresAt }
BookingStatus   PENDING | CONFIRMED | CANCELLED | EXPIRED
PaymentResponse { bookingId; payment /* ACCEPTED | REFUSED */; amount }

QueueStatusResponse { eventId; state /* WAITING | ADMITTED | NOT_IN_QUEUE */; position?; estimatedWaitSeconds?;
                      entryToken?; tokenExpiresAt?; newlyJoined? }
```

### Rules enforced by the backend

| Rule | Where | Answer when broken |
| --- | --- | --- |
| Sales must be open (`VENTES_OUVERTES`; `COMPLET` is passed on to Inventory) | reserve | 409 |
| Flash sales need a valid waiting-room `entryToken` (valid 10 min) | reserve | 403 |
| At most 4 tickets per client and event | reserve | 400 above 4 in one booking, 409 across bookings |
| The account needs an email address | reserve | 422 |
| Tier `category` is required when the event has several tiers | reserve | 400 |
| Seats are held for 5 minutes | reserve | booking becomes `EXPIRED` |
| Payment is refused when under 30 s remain | pay | 409 |
| One key per booking; retries must resend the same key; a key cannot serve two bookings | pay | 400 or 409 |
| Payment service down | pay | 503, retry with the same key |
| No cancel once a payment has started | cancel | 409 |
| Another client's booking | bookings | 404 |

`pay` answers before the booking changes. `CONFIRMED` or `CANCELLED` arrives later through Kafka, so the UI polls endpoint 8.

## 2. Other endpoints reachable through the gateway

The `ADMIN` endpoints on events and organizers serve the `/admin` pages.

| Method | Path | Role | Request / response |
| --- | --- | --- | --- |
| GET | `/api/bookings/event/{id}` | CLIENT | Catalog event as a raw map. Duplicates endpoint 2. |
| GET | `/api/queue/tokens/{token}/validate?eventId=` | CLIENT | `TokenValidationResponse`. Called by Booking. |
| GET | `/api/queue/{eventId}/stats` | ADMIN, ORGANIZER | `QueueStatsResponse` |
| GET | `/api/queue/ping` | any signed-in user | text |
| GET | `/api/events/mine` | ORGANIZER | `EventDetail[]` |
| POST | `/api/events` | ORGANIZER | `EventRequest` / 201 `EventDetail` |
| PUT | `/api/events/{id}` | ORGANIZER | `EventRequest` / `EventDetail` |
| POST | `/api/events/{id}/submit` | ORGANIZER | `EventDetail` |
| GET | `/api/events/pending` | ADMIN | `EventDetail[]` |
| POST | `/api/events/{id}/approve`, `/resume`, `/cancel` | ADMIN | `EventDetail` |
| POST | `/api/events/{id}/reject`, `/suspend` | ADMIN | `ReasonRequest { reason }` / `EventDetail` |
| PUT | `/api/organizers/me` | ORGANIZER | `OrganizerRequest { companyName }` / `OrganizerResponse` |
| GET | `/api/organizers/me` | ORGANIZER | `OrganizerResponse` |
| GET | `/api/organizers?status=` | ADMIN | `OrganizerResponse[]` |
| POST | `/api/organizers/{id}/approve` | ADMIN | `OrganizerResponse` |
| POST | `/api/organizers/{id}/reject` | ADMIN | `ReasonRequest` / `OrganizerResponse` |

`EventRequest { title; description; category; city; venue; eventDate; salesOpenAt; flashSale; ticketCategories: { code; name; price; capacity }[] }`

## 3. Not routed by the gateway (service to service, or diagnostics)

| Method | Path | Caller |
| --- | --- | --- |
| PUT | `/internal/bookings/events/{eventId}/cancellation` | Catalog |
| PUT, DELETE | `/internal/inventory/holds/{bookingId}` | Booking |
| PUT | `/internal/inventory/holds/{bookingId}/payment` | Booking |
| GET | `/internal/inventory/events/{eventId}/availability` | Catalog |
| PUT | `/internal/inventory/events/{eventId}/stock` | Catalog |
| POST | `/internal/payments` | Booking |
| PUT | `/internal/payments/bookings/{bookingId}/refund` | Booking |
| PUT | `/internal/payments/events/{eventId}/cancellation` | Catalog |
| GET | `/api/inventory/ping`, `/api/inventory/redis/test` | diagnostics |
| POST | `/api/inventory/db/test`, `/api/inventory/redis/test` | diagnostics |
| GET | `/api/notifications/ping` | diagnostics |

## 4. Missing endpoints, mocked in the UI

Each one sits behind the `DiscoveryService` or `ArtworkService` interface and carries a visible "MOCK" label.

| Need | Stand-in |
| --- | --- |
| Featured events | Picked in the browser from the real event list: flash sales first, then soonest |
| Search by event name | Filters real event pages in the browser, up to 5 pages |
| List of cities | Static suggestions. The city filter itself is real. |
| Event image | A free photo chosen by category and city, otherwise a generated poster |

## 5. Backend gaps that affect the UI

1. **No CORS on the gateway**, and preflight `OPTIONS` calls need a token. A browser on another origin is blocked. The dev server proxies `/api` to avoid this.
2. **Dates have no time zone.** Runtimes even disagree about Morocco: on one machine Windows and Node use UTC+0 while Edge and Java use UTC+1. For `expiresAt` the UI recovers the offset from the `Date` response header. For `salesOpenAt` it relies on `backendUtcOffset` in the environment files. Sending UTC instants, as the waiting room does, would remove both workarounds.
3. **`BookingResponse` does not say whether payment has started.** The UI remembers it per browser and otherwise relies on the 409.
4. **Errors have no machine-readable code.** Several 409s differ only by their French sentence.
5. **Events have no image**, and `BookingResponse` has no venue.
6. **The Keycloak realm is not exported in the repo**, so the UI repo has its own in `tools/keycloak/`.
7. **An organizer cannot sign up alone.** `PUT /api/organizers/me` already requires the `ORGANIZER` role, and no endpoint gives it. An administrator has to add it in Keycloak first.
8. **No global statistics for the administrator**, and no list of suspended, ended or cancelled events. The `/admin` pages read every event by number and derive the figures from its stock. Expired orders and paid revenue cannot be known from there.
