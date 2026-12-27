import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { BookingsApi } from '../core/api';
import { Clock } from '../core/clock';
import { Booking } from '../core/models';
import { HoldFlow } from './hold-flow';

const START = 1_000_000;

describe('HoldFlow', () => {
  const now = signal(START);
  let server: Booking;
  let api: {
    find: ReturnType<typeof vi.fn>;
    pay: ReturnType<typeof vi.fn<(id: number, key: string) => Observable<unknown>>>;
    cancel: ReturnType<typeof vi.fn>;
  };

  const fail = (status: number, detail = '') =>
    throwError(() => new HttpErrorResponse({ status, error: { detail } }));

  const create = async () => {
    const flow = TestBed.inject(HoldFlow);
    await flow.open(7);
    return flow;
  };

  beforeEach(() => {
    localStorage.clear();
    now.set(START);
    server = { id: 7, status: 'PENDING', deadline: START + 300_000, totalAmount: 500 } as Booking;
    api = {
      find: vi.fn(() => of({ ...server })),
      pay: vi.fn(() => of({ bookingId: 7, payment: 'ACCEPTED', amount: 500 })),
      cancel: vi.fn(() => of({ ...server, status: 'CANCELLED' })),
    };
    TestBed.configureTestingModule({
      providers: [
        HoldFlow,
        { provide: BookingsApi, useValue: api },
        { provide: Clock, useValue: { now, sync: () => undefined } },
      ],
    });
  });

  it('allows paying and cancelling at first', async () => {
    const flow = await create();
    expect(flow.view()).toBe('payable');
    expect(flow.canCancel()).toBe(true);
  });

  it('closes payment when 30 seconds remain, as the backend does', async () => {
    const flow = await create();
    now.set(START + 269_000);
    expect(flow.view()).toBe('payable');
    now.set(START + 270_000);
    expect(flow.view()).toBe('too-late');
    await flow.pay();
    expect(api.pay).not.toHaveBeenCalled();
    now.set(START + 300_000);
    expect(flow.view()).toBe('releasing');
  });

  it('waits for the final status after an accepted payment', async () => {
    const flow = await create();
    await flow.pay();
    expect(flow.outcome()).toBe('ACCEPTED');
    expect(flow.view()).toBe('settling');
    server.status = 'CONFIRMED';
    await flow.refresh();
    expect(flow.view()).toBe('closed');
  });

  it('retries with the same key and no longer offers to cancel', async () => {
    api.pay.mockImplementationOnce(() => fail(503, 'Paiement indisponible, réessayez'));
    const flow = await create();
    await flow.pay();
    expect(flow.view()).toBe('payable');
    expect(flow.actionError()).toContain('only be charged once');
    expect(flow.canCancel()).toBe(false);
    await flow.cancel();
    expect(api.cancel).not.toHaveBeenCalled();

    await flow.pay();
    const [first, second] = api.pay.mock.calls;
    expect(first[1]).toMatch(/^.{1,100}$/);
    expect(second[1]).toBe(first[1]);
  });

  it('remembers after a reload that payment has started', async () => {
    api.pay.mockImplementationOnce(() => fail(0));
    await (await create()).pay();
    const key = api.pay.mock.calls[0][1];

    TestBed.resetTestingModule().configureTestingModule({
      providers: [
        HoldFlow,
        { provide: BookingsApi, useValue: api },
        { provide: Clock, useValue: { now, sync: () => undefined } },
      ],
    });
    const reloaded = await create();
    expect(reloaded.canCancel()).toBe(false);
    await reloaded.pay();
    expect(api.pay.mock.calls[1][1]).toBe(key);
  });

  it('keeps cancelling possible when the payment was rejected before it started', async () => {
    api.pay.mockImplementationOnce(() => fail(401));
    const flow = await create();
    await flow.pay();
    expect(flow.canCancel()).toBe(true);
  });

  it('sends one payment for a double click', async () => {
    const flow = await create();
    await Promise.all([flow.pay(), flow.pay()]);
    expect(api.pay).toHaveBeenCalledTimes(1);
  });

  it('explains a cancel refused because another tab is paying', async () => {
    api.cancel.mockImplementationOnce(() => fail(409, 'Un paiement est en cours'));
    const flow = await create();
    await flow.cancel();
    expect(flow.actionError()).toContain('can no longer be cancelled');
  });

  it('offers an error state when the booking does not load', async () => {
    api.find.mockImplementationOnce(() => fail(404));
    const flow = await create();
    expect(flow.view()).toBe('error');
  });
});
