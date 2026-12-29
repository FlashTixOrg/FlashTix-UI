import {
  Component,
  computed,
  ElementRef,
  viewChild,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of, timeout } from 'rxjs';
import { BookingsApi, EventsApi } from '../core/api';
import { Booking, HOLD_MS } from '../core/models';
import { BookingStatusBadge, Message } from '../ui/bits';
import { Countdown } from '../ui/countdown';
import { MadPipe, WhenPipe } from '../ui/format';
import { Icon } from '../ui/icon';
import { Steps } from '../ui/steps';
import { keepFocusOn } from '../ui/keep-focus';
import { HoldFlow } from './hold-flow';

@Component({
  selector: 'app-booking-page',
  imports: [BookingStatusBadge, Countdown, Icon, MadPipe, Message, RouterLink, Steps, WhenPipe],
  providers: [HoldFlow],
  templateUrl: './booking.html',
  styleUrl: './booking.scss',
})
export class BookingPage {
  private readonly bookingsApi = inject(BookingsApi);
  private readonly eventsApi = inject(EventsApi);
  protected readonly flow = inject(HoldFlow);
  protected readonly downloading = signal<number | null>(null);
  protected readonly downloadError = signal('');
  protected readonly ticketNumbers = computed(() => {
    const booking = this.flow.booking();
    return booking?.status === 'CONFIRMED'
      ? Array.from({ length: booking.quantity }, (_, index) => index + 1)
      : [];
  });
  protected readonly holdSpan = HOLD_MS;

  readonly id = input.required({ transform: numberAttribute });
  protected readonly confirmingCancel = signal(false);
  private readonly cancelArea = viewChild<ElementRef<HTMLElement>>('cancelArea');

  protected readonly step = computed(() => {
    const status = this.flow.booking()?.status;
    return status === 'CONFIRMED' ? 3 : 2;
  });

  /** Changes only at thresholds, so screen readers are not told every second. */
  protected readonly announcement = computed(() => {
    switch (this.flow.view()) {
      case 'payable': {
        const left = this.flow.left();
        if (left > 120_000) {
          return '';
        }
        return left > 60_000 ? 'Less than 2 minutes left to pay.' : 'Less than 1 minute left.';
      }
      case 'too-late':
        return 'Payment is closed. Less than 30 seconds remain on this hold.';
      case 'paying':
        return 'Paying.';
      case 'settling':
        return 'Checking your payment.';
      case 'releasing':
        return 'Your hold has ended.';
      case 'closed':
        return `Booking ${this.flow.booking()?.status.toLowerCase()}.`;
      default:
        return '';
    }
  });

  constructor() {
    keepFocusOn(() => [this.flow.view(), this.flow.booking()?.status, this.flow.outcome()]);
    effect(() => {
      const id = this.id();
      untracked(() => void this.flow.open(id));
    });
  }

  protected async downloadTicket(booking: Booking, number: number): Promise<void> {
    if (this.downloading() !== null || booking.status !== 'CONFIRMED') {
      return;
    }
    this.downloadError.set('');
    this.downloading.set(number);
    try {
      const [pdf, qr, event] = await Promise.all([
        import('../core/ticket-pdf'),
        firstValueFrom(this.bookingsApi.ticketQr(booking.id, number).pipe(timeout(10_000))),
        firstValueFrom(
          this.eventsApi.find(booking.eventId).pipe(
            timeout(4000),
            catchError(() => of(undefined)),
          ),
        ),
      ]);
      if (this.flow.booking()?.id === booking.id && this.flow.booking()?.status === 'CONFIRMED') {
        pdf.downloadTicketPdf(booking, number, qr, event);
      }
    } catch {
      this.downloadError.set('The ticket PDF is temporarily unavailable. Try again or use the QR code from your email.');
    } finally {
      this.downloading.set(null);
    }
  }

  protected askCancel(asking: boolean): void {
    this.confirmingCancel.set(asking);
    // The button that had the focus is gone: go to the first one that replaced it.
    setTimeout(() => this.cancelArea()?.nativeElement.querySelector('button')?.focus());
  }
}
