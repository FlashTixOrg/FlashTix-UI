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
import { HOLD_MS } from '../core/models';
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
  protected readonly flow = inject(HoldFlow);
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

  protected askCancel(asking: boolean): void {
    this.confirmingCancel.set(asking);
    // The button that had the focus is gone: go to the first one that replaced it.
    setTimeout(() => this.cancelArea()?.nativeElement.querySelector('button')?.focus());
  }
}
