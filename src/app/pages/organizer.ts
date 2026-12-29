import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { catchError, firstValueFrom, of, retry, throwError, timer } from 'rxjs';
import { EventCategory, EventDetail, EventStatus } from '../core/models';
import { OrganizerAccount, OrganizerApi } from '../core/organizer-api';
import { Auth } from '../core/auth';
import { statusOf } from '../core/problem';
import { Message } from '../ui/bits';
import { MadPipe, WhenPipe } from '../ui/format';
import { Poster } from '../ui/poster';

const EVENT_LABELS: Record<EventStatus, string> = {
  BROUILLON: 'Brouillon',
  EN_ATTENTE: 'En attente de validation',
  PUBLIE: 'Publié',
  VENTES_OUVERTES: 'Ventes ouvertes',
  COMPLET: 'Complet',
  SUSPENDU: 'Suspendu',
  TERMINE: 'Terminé',
  ANNULE: 'Annulé',
};

@Component({
  selector: 'app-organizer-page',
  imports: [MadPipe, Message, Poster, RouterLink, RouterLinkActive, WhenPipe],
  templateUrl: './organizer.html',
  styleUrl: './organizer.scss',
})
export class OrganizerPage {
  private readonly api = inject(OrganizerApi);
  protected readonly auth = inject(Auth);
  private readonly routeData = inject(ActivatedRoute).snapshot.data;
  protected readonly eventsPage = this.routeData['eventsPage'] === true;
  protected readonly statisticsPage = this.routeData['statisticsPage'] === true;
  protected readonly draftSaved =
    inject(Router).currentNavigation()?.extras.state?.['draftSaved'] === true;
  protected readonly title = this.statisticsPage
    ? 'Statistiques de vente'
    : this.eventsPage
      ? 'Mes événements'
      : 'Mon compte organisateur';
  protected readonly labels = EVENT_LABELS;
  protected readonly categories: Record<EventCategory, string> = {
    CONCERT: 'Concert',
    FESTIVAL: 'Festival',
    MATCH: 'Match',
    THEATRE: 'Théâtre',
    AUTRE: 'Autre',
  };

  protected readonly account = rxResource({
    stream: () =>
      this.api
        .account()
        .pipe(
          catchError((error: unknown) =>
            statusOf(error) === 404 ? of(null) : throwError(() => error),
          ),
        ),
  });
  protected readonly events = rxResource({
    params: () =>
      this.eventsPage || (this.account.hasValue() && this.account.value()) ? true : undefined,
    stream: () => this.api.events(),
  });
  protected readonly sales = rxResource({
    params: () => (this.statisticsPage ? true : undefined),
    stream: () =>
      this.api.sales().pipe(
        retry({
          count: 7,
          delay: (error: unknown) =>
            statusOf(error) === 503 ? timer(5000) : throwError(() => error),
        }),
      ),
  });
  protected readonly salesByEvent = computed(
    () =>
      new Map(
        (this.sales.hasValue() ? this.sales.value() : []).map((sale) => [sale.eventId, sale]),
      ),
  );
  protected readonly periods = [7, 30, 90] as const;
  protected readonly period = signal<number>(30);
  protected readonly chartView = signal<'chart' | 'table'>('chart');
  private readonly salesDate = new Intl.DateTimeFormat('fr-MA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  protected readonly chartEvent = signal('');
  protected readonly dailySales = computed(() => {
    const selected = this.chartEvent();
    const totals = new Map<string, number>();
    for (const [id, sales] of this.salesByEvent()) {
      if (selected && String(id) !== selected) continue;
      for (const { day, ticketsSold } of sales.daily ?? []) {
        totals.set(day, (totals.get(day) ?? 0) + ticketsSold);
      }
    }
    const today = new Date();
    return Array.from({ length: this.period() }, (_, index) => {
      const day = new Date(
        Date.UTC(
          today.getFullYear(),
          today.getMonth(),
          today.getDate() - this.period() + index + 1,
        ),
      )
        .toISOString()
        .slice(0, 10);
      return { day, sold: totals.get(day) ?? 0 };
    });
  });
  protected readonly chartStep = computed(() => {
    const peak = Math.max(0, ...this.dailySales().map(({ sold }) => sold));
    return Math.max(1, Math.ceil(peak / 4));
  });
  protected readonly chartTicks = computed(() =>
    [4, 3, 2, 1, 0].map((tick) => tick * this.chartStep()),
  );
  protected readonly chartMax = computed(() => 4 * this.chartStep());
  protected readonly chartTickets = computed(() =>
    this.dailySales().reduce((total, day) => total + day.sold, 0),
  );
  protected readonly bestSeller = computed(() => {
    if (!this.events.hasValue()) return null;
    return (
      this.events
        .value()
        .map((event) => ({
          title: event.title,
          id: event.id,
          sold: this.salesByEvent().get(event.id)?.ticketsSold ?? 0,
        }))
        .filter((event) => event.sold > 0)
        .sort((a, b) => b.sold - a.sold || a.id - b.id)[0] ?? null
    );
  });
  protected readonly vipSold = computed(() =>
    [...this.salesByEvent().values()]
      .flatMap((sale) => sale.categories ?? [])
      .filter(({ code, name }) =>
        [code, name].some((label) => /(^|[^a-z0-9])vip([^a-z0-9]|$)/i.test(label ?? '')),
      )
      .reduce((total, category) => total + category.ticketsSold, 0),
  );
  protected readonly salesTotal = computed(() =>
    [...this.salesByEvent().values()].reduce(
      (total, sale) => ({
        ticketsSold: total.ticketsSold + sale.ticketsSold,
        reservations: total.reservations + sale.reservations,
        revenue: total.revenue + sale.revenue,
      }),
      { ticketsSold: 0, reservations: 0, revenue: 0 },
    ),
  );
  protected readonly draftsToReview = computed(() =>
    this.events.hasValue()
      ? this.events.value().filter(({ status }) => status === 'BROUILLON')
      : [],
  );
  protected readonly pendingEvents = computed(() =>
    this.events.hasValue()
      ? this.events.value().filter(({ status }) => status === 'EN_ATTENTE')
      : [],
  );
  protected readonly profileActivity = computed(() => {
    const events = this.events.hasValue() ? this.events.value() : [];
    const statuses = new Map<EventStatus, number>();
    for (const event of events) {
      statuses.set(event.status, (statuses.get(event.status) ?? 0) + 1);
    }
    return { total: events.length, statuses };
  });
  protected readonly error = computed(() => {
    const resource = this.eventsPage ? this.events : this.account;
    return resource.error() ? this.errorMessage(resource.error()) : '';
  });
  protected readonly saving = signal(false);
  protected readonly actionError = signal('');

  protected readonly approved = computed(
    () => this.account.hasValue() && this.account.value()?.status === 'VALIDE',
  );
  protected readonly confirmId = signal<number | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submissionError = signal('');
  protected readonly submittedTitle = signal('');

  protected formatSalesDay(day: string): string {
    return this.salesDate.format(new Date(day));
  }

  protected confirmSubmission(id: number): void {
    this.submittedTitle.set('');
    this.submissionError.set('');
    this.confirmId.set(id);
  }

  protected async submitDraft(event: EventDetail): Promise<void> {
    if (
      !this.approved() ||
      this.submitting() ||
      this.confirmId() !== event.id ||
      event.status !== 'BROUILLON'
    )
      return;

    this.submissionError.set('');
    this.submitting.set(true);
    try {
      const updated = await firstValueFrom(this.api.submitDraft(event.id));
      this.events.update((events) =>
        events?.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
      this.confirmId.set(null);
      this.submittedTitle.set(updated.title);
    } catch (error) {
      const detail: unknown = error instanceof HttpErrorResponse ? error.error?.detail : undefined;
      this.submissionError.set(
        typeof detail === 'string' && [400, 403, 409].includes(statusOf(error))
          ? detail
          : this.errorMessage(error),
      );
      if (statusOf(error) === 409) {
        this.confirmId.set(null);
        this.events.reload();
      } else if (statusOf(error) === 403) {
        this.confirmId.set(null);
        this.account.reload();
      }
    } finally {
      this.submitting.set(false);
    }
  }

  protected async apply(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    const form = event.currentTarget as HTMLFormElement;
    const companyName = String(new FormData(form).get('companyName') ?? '').trim();
    if (!companyName || companyName.length > 200) {
      this.actionError.set('Saisissez le nom de votre organisation, avec 200 caractères maximum.');
      return;
    }

    this.saving.set(true);
    this.actionError.set('');
    try {
      this.account.set(await firstValueFrom(this.api.apply(companyName)));
    } catch (error) {
      this.actionError.set(this.errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  private errorMessage(error: unknown): string {
    switch (statusOf(error)) {
      case 401:
        return 'Votre session a expiré. Reconnectez-vous pour continuer.';
      case 403:
        return 'Ce compte ne dispose pas des droits organisateur.';
      case 400:
        return 'Vérifiez le nom de votre organisation et réessayez.';
      default:
        return 'Le service est indisponible. Réessayez dans un instant.';
    }
  }
}
