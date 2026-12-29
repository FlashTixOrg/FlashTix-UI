import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import { EventCategory, EventDetail, EventStatus } from '../core/models';
import { OrganizerAccount, OrganizerApi } from '../core/organizer-api';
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
  protected readonly eventsPage = inject(ActivatedRoute).snapshot.data['eventsPage'] === true;
  protected readonly draftSaved =
    inject(Router).currentNavigation()?.extras.state?.['draftSaved'] === true;
  protected readonly title = this.eventsPage ? 'Mes événements' : 'Mon compte organisateur';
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
    params: () => (this.eventsPage ? true : undefined),
    stream: () => this.api.events(),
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

  protected refreshEvents(): void {
    if (this.submitting()) return;
    this.confirmId.set(null);
    this.account.reload();
    this.events.reload();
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
