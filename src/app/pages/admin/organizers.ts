import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AdminApi, adminError, OrganizerStatus } from '../../core/admin-api';
import { OrganizerAccount } from '../../core/organizer-api';
import { Message } from '../../ui/bits';
import { AdminFrame } from './admin-frame';
import { DecisionForm } from './decision-form';
import { Decisions } from './shared';

const VIEWS: { status: OrganizerStatus; name: string; empty: string }[] = [
  { status: 'EN_ATTENTE', name: 'En attente', empty: 'Aucune demande à traiter.' },
  { status: 'VALIDE', name: 'Validés', empty: 'Aucun organisateur validé.' },
  { status: 'REFUSE', name: 'Refusés', empty: 'Aucune demande refusée.' },
];

@Component({
  selector: 'app-admin-organizers',
  imports: [AdminFrame, DecisionForm, Message, RouterLink],
  templateUrl: './organizers.html',
  styleUrl: './organizers.scss',
})
export class AdminOrganizersPage {
  private readonly api = inject(AdminApi);
  /** From the address, so a reload or a link keeps the same list. */
  readonly statut = input<string>();

  protected readonly views = VIEWS;
  protected readonly view = computed(
    () => VIEWS.find(({ status }) => status === this.statut()) ?? VIEWS[0],
  );
  protected readonly organizers = rxResource({
    params: () => this.view().status,
    stream: ({ params }) => this.api.organizers(params),
  });
  protected readonly decisions = new Decisions<string, 'approve' | 'reject'>(() =>
    this.organizers.reload(),
  );
  protected readonly message = adminError;

  protected approve(organizer: OrganizerAccount): Promise<void> {
    return this.decisions.run(
      this.api.approveOrganizer(organizer.id),
      `« ${organizer.companyName} » est validé et peut créer des événements.`,
      () => this.remove(organizer.id),
    );
  }

  protected reject(organizer: OrganizerAccount, reason: string): Promise<void> {
    return this.decisions.run(
      this.api.rejectOrganizer(organizer.id, reason),
      organizer.status === 'VALIDE'
        ? `La validation de « ${organizer.companyName} » est retirée.`
        : `La demande de « ${organizer.companyName} » est refusée.`,
      () => this.remove(organizer.id),
    );
  }

  /** A decided account belongs to another list. */
  private remove(id: string): void {
    this.organizers.update((all) => all?.filter((entry) => entry.id !== id));
  }
}
