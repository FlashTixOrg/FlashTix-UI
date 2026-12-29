import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { BookingsApi, EventsApi } from '../core/api';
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
