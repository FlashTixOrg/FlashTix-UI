import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Banner and tabs shared by the administrator pages. */
@Component({
  selector: 'app-admin-frame',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <div class="page">
      <header class="heading">
        <p>Espace administrateur</p>
        <h1 tabindex="-1">{{ heading() }}</h1>
      </header>
      <nav class="tabs" aria-label="Espace administrateur">
        @for (tab of tabs; track tab.link) {
          <a
            [routerLink]="tab.link"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{
              paths: 'exact',
              queryParams: 'ignored',
              fragment: 'ignored',
              matrixParams: 'ignored',
            }"
            ariaCurrentWhenActive="page"
            >{{ tab.name }}</a
          >
        }
      </nav>
      <div class="content"><ng-content /></div>
    </div>
  `,
  styles: `
    @use '../client-theme';

    .page {
      max-width: 90rem;
    }
    .heading {
      display: grid;
      gap: var(--space-2);
      padding: clamp(1.25rem, 4vw, 2.5rem);
      border-radius: var(--radius-panel);
      background: linear-gradient(135deg, var(--stage), var(--stage-deep));
      color: var(--on-stage);
    }
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-5);
      margin-block: var(--space-4) var(--space-5);
      border-bottom: 1px solid var(--line);

      a {
        padding: var(--space-3) 0;
        border-bottom: 2px solid transparent;
        color: var(--text-muted);
        font-weight: 650;
        text-decoration: none;

        &:is(.active, :hover, :focus-visible) {
          border-color: var(--action);
          color: var(--link);
        }
      }
    }
    .content {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-5);
    }
  `,
})
export class AdminFrame {
  readonly heading = input.required<string>();
  protected readonly tabs = [
    { link: '/admin', name: 'Tableau de bord' },
    { link: '/admin/organizers', name: 'Organisateurs' },
    { link: '/admin/validation', name: 'Événements à valider' },
    { link: '/admin/events', name: 'Tous les événements' },
  ];
}
