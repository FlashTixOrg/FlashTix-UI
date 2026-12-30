import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { BookingsApi, EventsApi, QueueApi } from '../core/api';
import { Auth } from '../core/auth';
import { CheckoutPage } from './checkout';

describe('Numbered seat checkout', () => {
  it('sends the selected seat and opens the corresponding payment page', async () => {
    const create = vi.fn().mockReturnValue(of({ id: 42 }));
    TestBed.configureTestingModule({
      imports: [CheckoutPage],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: { isClient: () => true } },
        { provide: BookingsApi, useValue: { create } },
        {
          provide: EventsApi,
          useValue: {
            find: () =>
              of({
                id: 1,
                title: 'Festival',
                city: 'Essaouira',
                venue: 'Théâtre',
                eventDate: '2099-06-12T20:00',
                flashSale: false,
                ticketCategories: [
                  {
                    code: 'STANDARD',
                    name: 'Standard',
                    price: 150,
                    seats: Array.from({ length: 30 }, (_, index) => 'A' + (index + 1)),
                  },
                ],
              }),
          },
        },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(CheckoutPage);
    fixture.componentRef.setInput('eventId', 1);
    await fixture.whenStable();

    const button = (): HTMLButtonElement => fixture.nativeElement.querySelector('.reserve-button');
    expect(button().disabled).toBe(true);
    const options = (): HTMLButtonElement[] =>
      Array.from(fixture.nativeElement.querySelectorAll('.seat-option'));
    expect(options()).toHaveLength(12);
    const next = Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('.seat-pages button'),
    ).find((element) => element.textContent.trim() === 'Next');
    next?.click();
    await fixture.whenStable();
    expect(options()[0].textContent.trim()).toBe('A13');

    const search: HTMLInputElement = fixture.nativeElement.querySelector('#seat-search');
    search.value = 'a29';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(options()).toHaveLength(1);
    expect(options()[0].textContent.trim()).toBe('A29');
    options()[0].click();
    await fixture.whenStable();
    expect(options()[0].getAttribute('aria-pressed')).toBe('true');

    search.value = '';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.seat-chip').textContent).toContain('A29');
    expect(button().disabled).toBe(false);
    button().click();
    await fixture.whenStable();

    expect(create).toHaveBeenCalledWith({
      eventId: 1,
      quantity: 1,
      category: 'STANDARD',
      seats: ['A29'],
      entryToken: undefined,
    });
    expect(navigate).toHaveBeenCalledWith(['/bookings', 42], { replaceUrl: true });
  });
});

describe('Flash sale turn', () => {
  const START = Date.parse('2027-01-01T12:00:00Z');
  const turn = (seconds: number) => ({
    eventId: 5,
    state: 'ADMITTED',
    entryToken: 'token',
    tokenExpiresAt: new Date(START + seconds * 1000).toISOString(),
  });

  beforeEach(() => vi.useFakeTimers({ now: START }));
  afterEach(() => vi.useRealTimers());

  async function open(status: ReturnType<typeof vi.fn>) {
    TestBed.configureTestingModule({
      imports: [CheckoutPage],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: { isClient: () => true } },
        { provide: QueueApi, useValue: { status } },
        {
          provide: EventsApi,
          useValue: {
            find: () =>
              of({
                id: 5,
                title: 'Concert',
                city: 'Rabat',
                venue: 'Théâtre',
                eventDate: '2099-06-12T20:00',
                flashSale: true,
                ticketCategories: [{ code: 'ORCH', name: 'Stalls', price: 300, seats: [] }],
              }),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(CheckoutPage);
    fixture.componentRef.setInput('eventId', 5);
    const after = async (ms: number): Promise<string> => {
      await vi.advanceTimersByTimeAsync(ms);
      fixture.detectChanges();
      return fixture.nativeElement.querySelector('.main').textContent;
    };
    return after;
  }

  it('goes back to the join screen when the turn runs out', async () => {
    const status = vi
      .fn()
      .mockReturnValueOnce(of(turn(10)))
      .mockReturnValue(of({ eventId: 5, state: 'NOT_IN_QUEUE' }));
    const after = await open(status);

    expect(await after(9_000)).toContain('It is your turn');
    expect(status).toHaveBeenCalledTimes(1);

    const text = await after(5_000);
    expect(text).toContain('Join the queue');
    expect(text).toContain('Your turn has expired');
    expect(text).not.toContain('It is your turn');
  });

  it('keeps the turn while the server still accepts it', async () => {
    const after = await open(vi.fn().mockReturnValue(of(turn(1))));
    expect(await after(8_000)).toContain('It is your turn');
  });
});
