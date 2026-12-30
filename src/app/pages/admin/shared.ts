import { signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { adminError } from '../../core/admin-api';
import { EventCategory, EventStatus } from '../../core/models';
import { statusOf } from '../../core/problem';

export const EVENT_LABELS: Record<EventStatus, string> = {
  BROUILLON: 'Brouillon',
  EN_ATTENTE: 'En attente de validation',
  PUBLIE: 'Publié',
  VENTES_OUVERTES: 'Ventes ouvertes',
  COMPLET: 'Complet',
  SUSPENDU: 'Suspendu',
  TERMINE: 'Terminé',
  ANNULE: 'Annulé',
};

export const CATEGORY_NAMES: Record<EventCategory, string> = {
  CONCERT: 'Concert',
  FESTIVAL: 'Festival',
  MATCH: 'Match',
  THEATRE: 'Théâtre',
  AUTRE: 'Autre',
};

/** One decision at a time on a list: which row is open, its progress and its outcome. */
export class Decisions<Id, Kind extends string> {
  readonly open = signal<{ id: Id; kind: Kind } | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly done = signal('');

  /** `refresh` runs when the server says that the row on screen is out of date. */
  constructor(private readonly refresh: () => void) {}

  start(id: Id, kind: Kind): void {
    if (this.busy()) return;
    this.error.set('');
    this.done.set('');
    this.open.set({ id, kind });
  }

  isOpen(id: Id): boolean {
    return this.open()?.id === id;
  }

  close(): void {
    if (!this.busy()) this.open.set(null);
  }

  async run<T>(call: Observable<T>, done: string, apply: (result: T) => void): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.done.set('');
    try {
      apply(await firstValueFrom(call));
      this.open.set(null);
      this.done.set(done);
    } catch (error) {
      this.error.set(adminError(error));
      if ([404, 409].includes(statusOf(error))) {
        this.open.set(null);
        this.refresh();
      }
    } finally {
      this.busy.set(false);
    }
  }
}
