import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AdminApi, adminError } from '../../core/admin-api';
import { EventDetail } from '../../core/models';
import { Message } from '../../ui/bits';
import { MontantPipe, QuandPipe } from '../../ui/format';
import { Poster } from '../../ui/poster';
import { AdminFrame } from './admin-frame';
import { DecisionForm } from './decision-form';
import { CATEGORY_NAMES, Decisions } from './shared';

/** Moderation queue. The backend sorts it by opening of sales, most urgent first. */
@Component({
  selector: 'app-admin-validation',
  imports: [AdminFrame, DecisionForm, MontantPipe, Message, Poster, QuandPipe],
  templateUrl: './validation.html',
  styleUrl: './validation.scss',
})
export class AdminValidationPage {
  private readonly api = inject(AdminApi);

  protected readonly categories = CATEGORY_NAMES;
  protected readonly pending = rxResource({ stream: () => this.api.pending() });
  /** Only adds the organizers' names, so the queue works without it. */
  private readonly catalogue = rxResource({ stream: () => this.api.events() });
  protected readonly organizerNames = computed(
    () =>
      new Map(
        (this.catalogue.hasValue() ? this.catalogue.value().events : []).map((event) => [
          event.id,
          event.organizerName,
        ]),
      ),
  );
  protected readonly decisions = new Decisions<number, 'approve' | 'reject'>(() =>
    this.pending.reload(),
  );
  protected readonly message = adminError;

  protected decide(event: EventDetail, reason: string): Promise<void> {
    const approve = this.decisions.open()?.kind === 'approve';
    return this.decisions.run(
      approve ? this.api.approve(event.id) : this.api.reject(event.id, reason),
      approve
        ? `« ${event.title} » est publié. Les ventes ouvriront à l’heure prévue.`
        : `« ${event.title} » est renvoyé à l’organisateur avec votre motif.`,
      () => this.pending.update((all) => all?.filter(({ id }) => id !== event.id)),
    );
  }
}
