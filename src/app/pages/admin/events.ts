import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ACTIVE, AdminApi, AdminEvent, adminError, VISIBLE } from '../../core/admin-api';
import { fold } from '../../core/discovery';
import { EventStatus } from '../../core/models';
import { Message } from '../../ui/bits';
import { QuandPipe } from '../../ui/format';
import { AdminFrame } from './admin-frame';
import { DecisionForm } from './decision-form';
import { CATEGORY_NAMES, Decisions, EVENT_LABELS } from './shared';
import { EventStatusBadge } from './status-badge';

type Kind = 'suspend' | 'resume' | 'cancel';

const FORMS: Record<Kind, { question: string; confirm: string }> = {
  suspend: {
    question:
      'Suspendre cet événement ? Il disparaît du catalogue et ses ventes sont gelées jusqu’à la reprise.',
    confirm: 'Suspendre',
  },
  resume: {
    question: 'Reprendre cet événement ? Il revient au catalogue et ses ventes reprennent.',
    confirm: 'Reprendre',
  },
  cancel: {
    question:
      'Annuler définitivement cet événement ? Les billets payés seront remboursés. Cette décision est irréversible.',
    confirm: 'Annuler l’événement',
  },
};

@Component({
  selector: 'app-admin-events',
  imports: [AdminFrame, DecisionForm, EventStatusBadge, Message, QuandPipe, RouterLink],
  templateUrl: './events.html',
  styleUrl: './events.scss',
})
export class AdminEventsPage {
  private readonly api = inject(AdminApi);
  readonly statut = input<string>();

  protected readonly categories = CATEGORY_NAMES;
  protected readonly labels = EVENT_LABELS;
  protected readonly forms = FORMS;
  protected readonly active = ACTIVE;
  protected readonly visible = VISIBLE;
  protected readonly statuses = (Object.keys(EVENT_LABELS) as EventStatus[]).filter(
    (status) => status !== 'BROUILLON',
  );
  protected readonly status = linkedSignal(() => {
    const wanted = this.statut();
    return this.statuses.find((status) => status === wanted) ?? '';
  });
  protected readonly search = signal('');

  protected readonly catalogue = rxResource({ stream: () => this.api.events() });
  protected readonly shown = computed(() => {
    const wanted = fold(this.search());
    const status = this.status();
    return (this.catalogue.hasValue() ? this.catalogue.value().events : []).filter(
      (event) =>
        (!status || event.status === status) &&
        fold(`${event.title} ${event.city} ${event.organizerName ?? ''}`).includes(wanted),
    );
  });
  protected readonly decisions = new Decisions<number, Kind>(() => this.catalogue.reload());
  protected readonly message = adminError;

  protected decide(event: AdminEvent, kind: Kind, reason: string): Promise<void> {
    const [call, done] = {
      suspend: [this.api.suspend(event.id, reason), 'est suspendu.'],
      resume: [this.api.resume(event.id), 'est de nouveau au catalogue.'],
      cancel: [this.api.cancel(event.id), 'est annulé. Les remboursements sont demandés.'],
    }[kind] as [ReturnType<AdminApi['resume']>, string];
    return this.decisions.run(call, `« ${event.title} » ${done}`, (updated) =>
      this.catalogue.update(
        (all) =>
          all && {
            ...all,
            events: all.events.map((entry) =>
              entry.id === updated.id ? { ...entry, ...updated } : entry,
            ),
          },
      ),
    );
  }

  protected reset(): void {
    this.search.set('');
    this.status.set('');
  }
}
