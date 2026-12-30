import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ACTIVE, AdminApi, adminError, seatsOf } from '../../core/admin-api';
import { EventStatus } from '../../core/models';
import { Message } from '../../ui/bits';
import { MontantPipe } from '../../ui/format';
import { AdminFrame } from './admin-frame';
import { EVENT_LABELS } from './shared';
import { EventStatusBadge } from './status-badge';

@Component({
  selector: 'app-admin-dashboard',
  imports: [AdminFrame, EventStatusBadge, Message, MontantPipe, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class AdminDashboardPage {
  private readonly api = inject(AdminApi);
  protected readonly message = adminError;

  protected readonly catalogue = rxResource({ stream: () => this.api.events() });
  protected readonly requests = rxResource({ stream: () => this.api.organizers('EN_ATTENTE') });

  private readonly events = computed(() =>
    this.catalogue.hasValue() ? this.catalogue.value().events : [],
  );
  protected readonly activeEvents = computed(
    () => this.events().filter(({ status }) => ACTIVE.includes(status)).length,
  );
  protected readonly pending = computed(
    () => this.events().filter(({ status }) => status === 'EN_ATTENTE').length,
  );
  protected readonly byStatus = computed(() =>
    (Object.keys(EVENT_LABELS) as EventStatus[])
      .map((status) => ({
        status,
        count: this.events().filter((event) => event.status === status).length,
      }))
      .filter(({ count }) => count > 0),
  );

  private readonly rows = computed(() =>
    this.events().flatMap((event) => {
      const seats = seatsOf(event);
      return seats ? [{ event, ...seats }] : [];
    }),
  );
  protected readonly best = computed(() =>
    this.rows()
      .filter(({ taken }) => taken > 0)
      .sort((a, b) => b.value - a.value || b.taken - a.taken || a.event.id - b.event.id)
      .slice(0, 10),
  );
  protected readonly totals = computed(() =>
    this.rows().reduce(
      (sum, row) => ({
        taken: sum.taken + row.taken,
        capacity: sum.capacity + row.capacity,
        value: sum.value + row.value,
      }),
      { taken: 0, capacity: 0, value: 0 },
    ),
  );

  protected readonly number = new Intl.NumberFormat('fr-FR');
  private readonly percentage = new Intl.NumberFormat('fr-FR', {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  protected fill({ taken, capacity }: { taken: number; capacity: number }): string {
    const rate = capacity ? taken / capacity : 0;
    // A few seats in a stadium must not read as none.
    return rate > 0 && rate < 0.001 ? '< 0,1 %' : this.percentage.format(rate);
  }

  protected reload(): void {
    this.catalogue.reload();
    this.requests.reload();
  }
}
