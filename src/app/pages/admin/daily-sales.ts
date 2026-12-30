import { Component, computed, input, signal } from '@angular/core';

const DAY = 86_400_000;
const label = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Tickets sold per day on the whole platform, as bars or as a table. */
@Component({
  selector: 'app-daily-sales',
  templateUrl: './daily-sales.html',
  styleUrl: './daily-sales.scss',
})
export class DailySales {
  /** The backend sends the last 90 days, one entry per event and day. */
  readonly sales = input.required<{ day: string; ticketsSold: number }[]>();

  protected readonly periods = [7, 30, 90] as const;
  protected readonly period = signal<number>(30);
  protected readonly table = signal(false);
  protected readonly pointed = signal<number | null>(null);

  protected readonly days = computed(() => {
    const totals = new Map<string, number>();
    for (const { day, ticketsSold } of this.sales()) {
      totals.set(day, (totals.get(day) ?? 0) + ticketsSold);
    }
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Array.from({ length: this.period() }, (_, index) => {
      const date = new Date(today - (this.period() - 1 - index) * DAY);
      return { name: label.format(date), sold: totals.get(date.toISOString().slice(0, 10)) ?? 0 };
    });
  });
  protected readonly total = computed(() => this.days().reduce((sum, { sold }) => sum + sold, 0));
  protected readonly step = computed(() =>
    niceStep(Math.max(...this.days().map(({ sold }) => sold)) / 4),
  );
  protected readonly ticks = computed(() => [4, 3, 2, 1, 0].map((tick) => tick * this.step()));
  /** What the pointer is on, otherwise the whole period. */
  protected readonly readout = computed(() => {
    const day = this.days()[this.pointed() ?? -1];
    return day ? `${tickets(day.sold)} le ${day.name}` : `${tickets(this.total())} sur la période`;
  });
  protected readonly tickets = tickets;

  protected show(days: number): void {
    this.pointed.set(null);
    this.period.set(days);
  }

  protected move(event: Event, by: number): void {
    event.preventDefault();
    const last = this.days().length - 1;
    this.pointed.update((index) => Math.min(last, Math.max(0, (index ?? last + 1) + by)));
  }
}

function tickets(count: number): string {
  return `${count.toLocaleString('fr-FR')} ${count > 1 ? 'billets vendus' : 'billet vendu'}`;
}

/** 1, 2 or 5 times a power of ten, so that the axis reads easily. */
export function niceStep(raw: number): number {
  if (raw <= 1) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 5].find((factor) => factor * power >= raw) ?? 10) * power;
}
