import { Component, computed, DestroyRef, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BookingsApi } from '../core/api';
import { Clock } from '../core/clock';
import { Booking } from '../core/models';
import { describeError } from '../core/problem';
import { BookingStatusBadge, Message } from '../ui/bits';
import { formatLeft, MadPipe, WhenPipe } from '../ui/format';
import { Icon } from '../ui/icon';

@Component({
  selector: 'app-bookings-page',
  imports: [BookingStatusBadge, Icon, MadPipe, Message, RouterLink, WhenPipe],
  template: `
    <div class="page">
      <header class="booking-heading">
        <h1 tabindex="-1">My bookings</h1>
        <a class="btn" routerLink="/">Browse events <app-icon name="right" /></a>
      </header>
      @if (list.hasValue()) {
        @if (list.value().length) {
          <ul>
            @for (b of list.value(); track b.id) {
              <li class="reservation">
                <span class="stamp"><app-icon name="ticket" /></span>
                <div class="what">
                  <h2>
                    <a [routerLink]="['/bookings', b.id]">{{ b.eventTitle }}</a>
                  </h2>
                  <p>{{ b.eventDate | when }}{{ b.eventCity ? ', ' + b.eventCity : '' }}</p>
                  <p class="muted">
                    {{ b.quantity }} {{ b.quantity === 1 ? 'ticket' : 'tickets'
                    }}{{ b.categoryName ? ', ' + b.categoryName : '' }}. Booking {{ b.id }}.
                  </p>
                </div>
                <div class="state">
                  <app-booking-status [status]="b.status" />
                  <p class="small num">{{ note(b) }}</p>
                </div>
                <div class="end">
                  <strong class="num">{{ b.totalAmount | mad }}</strong>
                  @if (b.status === 'PENDING' && left(b) > 0) {
                    <a class="btn" [routerLink]="['/bookings', b.id]"
                      >Finish booking<span class="sr-only"> {{ b.eventTitle }}</span></a
                    >
                  }
                </div>
              </li>
            }
          </ul>
        } @else {
          <app-message
            heading="No bookings yet"
            body="Tickets you reserve show up here, with their payment status."
            icon="ticket"
          />
        }
      } @else if (list.error()) {
        <app-message heading="Your bookings did not load" [body]="problem()" [error]="true">
          <button class="btn" type="button" (click)="list.reload()">Try again</button>
        </app-message>
      } @else {
        <p class="sr-only" role="status">Loading your bookings</p>
        <ul aria-hidden="true">
          @for (i of [1, 2, 3]; track i) {
            <li><div class="skeleton line"></div></li>
          }
        </ul>
      }
    </div>
  `,
  styleUrl: './bookings.scss',
})
export class BookingsPage {
  private readonly api = inject(BookingsApi);
  private readonly clock = inject(Clock);

  protected readonly list = rxResource({ stream: () => this.api.mine() });
  protected readonly problem = computed(() => describeError(this.list.error()));

  constructor() {
    // Pending bookings change by themselves: expiry runs every 15 s on the server.
    const timer = setInterval(() => {
      if (this.list.hasValue() && this.list.value().some((b) => b.status === 'PENDING')) {
        this.api.mine().subscribe({ next: (list) => this.list.set(list), error: () => undefined });
      }
    }, 10_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected left(b: Booking): number {
    return b.deadline - this.clock.now();
  }

  protected note(b: Booking): string {
    switch (b.status) {
      case 'PENDING':
        return this.left(b) > 0
          ? `Hold ends in ${formatLeft(this.left(b))}`
          : 'Waiting for the final status';
      case 'CONFIRMED':
        return b.ticketUsable ? 'Tickets sent by email' : 'Event has passed';
      case 'EXPIRED':
        return 'Not paid in time, not charged';
      case 'CANCELLED':
        return b.refund === 'DONE' ? 'Refunded' : b.refund ? 'Refund on its way' : 'Not charged';
    }
  }
}
