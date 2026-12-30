import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ACTIVE, AdminApi, adminError } from '../../core/admin-api';
import { EventStatus } from '../../core/models';
import { statusOf } from '../../core/problem';
import { Message } from '../../ui/bits';
import { MontantPipe } from '../../ui/format';
import { AdminFrame } from './admin-frame';
import { DailySales } from './daily-sales';
import { EVENT_LABELS } from './shared';
import { EventStatusBadge } from './status-badge';

@Component({
  selector: 'app-admin-dashboard',
  imports: [AdminFrame, DailySales, EventStatusBadge, MontantPipe, Message, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class AdminDashboardPage {
  private readonly api = inject(AdminApi);
  protected readonly message = adminError;

  protected readonly catalogue = rxResource({ stream: () => this.api.events() });
  protected readonly stats = rxResource({ stream: () => this.api.stats() });
  protected readonly requests = rxResource({ stream: () => this.api.organizers('EN_ATTENTE') });
  protected readonly pending = rxResource({ stream: () => this.api.pending() });

  /** A backend without the endpoint refuses it (403) even to an administrator. */
  protected readonly statsMissing = computed(() =>
    [403, 404].includes(statusOf(this.stats.error())),
  );

  private readonly events = computed(() =>
    this.catalogue.hasValue() ? this.catalogue.value().events : [],
  );
  private readonly sales = computed(() => (this.stats.hasValue() ? this.stats.value().sales : []));
  protected readonly activeEvents = computed(
    () => this.events().filter(({ status }) => ACTIVE.includes(status)).length,
  );
  protected readonly byStatus = computed(() =>
    (Object.keys(EVENT_LABELS) as EventStatus[])
      .map((status) => ({
        status,
        count: this.events().filter((event) => event.status === status).length,
      }))
      .filter(({ count }) => count > 0),
  );

  /** One row per event that went on sale. A cancelled event keeps no sale: its orders are refunded. */
  private readonly rows = computed(() => {
    const sales = new Map(this.sales().map((sale) => [sale.eventId, sale]));
    const expired = new Map(
      (this.stats.hasValue() ? this.stats.value().expired : []).map((e) => [e.eventId, e.expired]),
    );
    return this.events()
      .filter(({ status }) => status !== 'EN_ATTENTE')
      .map((event) => {
        const sold = sales.get(event.id)?.ticketsSold ?? 0;
        return {
          event,
          sold,
          revenue: sales.get(event.id)?.revenue ?? 0,
          expired: expired.get(event.id) ?? 0,
          fill: event.capacity ? sold / event.capacity : 0,
        };
      });
  });
  protected readonly best = computed(() =>
    this.rows()
      .filter(({ sold, expired }) => sold || expired)
      .sort((a, b) => b.revenue - a.revenue || b.sold - a.sold || a.event.id - b.event.id)
      .slice(0, 10),
  );
  protected readonly totals = computed(() => {
    const sold = this.sales().reduce((sum, sale) => sum + sale.ticketsSold, 0);
    const onSale = this.rows().filter(({ event }) => event.status !== 'ANNULE');
    const capacity = onSale.reduce((sum, { event }) => sum + (event.capacity ?? 0), 0);
    return {
      sold,
      orders: this.sales().reduce((sum, sale) => sum + sale.reservations, 0),
      revenue: this.sales().reduce((sum, sale) => sum + sale.revenue, 0),
      expired: (this.stats.hasValue() ? this.stats.value().expired : []).reduce(
        (sum, entry) => sum + entry.expired,
        0,
      ),
      fill: capacity ? onSale.reduce((sum, row) => sum + row.sold, 0) / capacity : 0,
    };
  });
  protected readonly daily = computed(() => this.sales().flatMap((sale) => sale.daily ?? []));

  protected readonly number = new Intl.NumberFormat('fr-FR');
  private readonly percentage = new Intl.NumberFormat('fr-FR', {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  protected percent(value: number): string {
    // A few seats in a stadium must not read as none.
    return value > 0 && value < 0.001 ? '< 0,1 %' : this.percentage.format(value);
  }

  protected reload(): void {
    for (const resource of [this.catalogue, this.stats, this.requests, this.pending]) {
      resource.reload();
    }
  }
}
