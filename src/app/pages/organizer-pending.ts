import { Component, inject } from '@angular/core';
import { Auth } from '../core/auth';

@Component({
  selector: 'app-organizer-pending',
  template: `
    <section class="page stack">
      <h1>Compte organisateur en attente de validation</h1>
      <p>Un administrateur doit valider votre accès à l’espace organisateur.</p>
      <p>Après validation, reconnectez-vous pour accéder à votre espace.</p>
      <button type="button" class="btn btn-quiet" (click)="auth.logout()">Se déconnecter</button>
    </section>
  `,
  styles: `
    @use './client-theme';

    button {
      justify-self: start;
    }
  `,
})
export class OrganizerPendingPage {
  protected readonly auth = inject(Auth);
}
