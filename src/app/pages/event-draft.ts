import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, map, of, throwError } from 'rxjs';
import { serverInstant } from '../core/hold-clock';
import { EVENT_CATEGORIES, EventCategory, EventDetail } from '../core/models';
import { EventDraft, OrganizerApi } from '../core/organizer-api';
import { statusOf } from '../core/problem';
import { Poster } from '../ui/poster';

type DraftAccess = { event: EventDetail | null; blocked?: string };

@Component({
  selector: 'app-event-draft-page',
  imports: [Poster, ReactiveFormsModule, RouterLink],
  templateUrl: './event-draft.html',
  styleUrl: './event-draft.scss',
})
export class EventDraftPage {
  private readonly api = inject(OrganizerApi);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly id = input<string>();
  protected readonly categories = EVENT_CATEGORIES;
  protected readonly categoryNames: Record<EventCategory, string> = {
    CONCERT: 'Concert',
    MATCH: 'Match',
    THEATRE: 'Théâtre',
    FESTIVAL: 'Festival',
    AUTRE: 'Autre',
  };
  protected readonly title = computed(() =>
    this.draftId() !== null ? 'Modifier le brouillon' : 'Créer un événement',
  );

  protected readonly access = rxResource({
    params: () => ({ id: this.id() }),
    stream: ({ params: { id } }) => {
      if (id === undefined) {
        return this.api.account().pipe(
          map((account): DraftAccess =>
            account.status === 'VALIDE'
              ? { event: null }
              : {
                  event: null,
                  blocked: 'Votre compte doit être validé avant de créer un événement.',
                },
          ),
          catchError((error: unknown) =>
            statusOf(error) === 404
              ? of<DraftAccess>({
                  event: null,
                  blocked:
                    'Demandez la validation de votre compte organisateur pour créer un événement.',
                })
              : throwError(() => error),
          ),
        );
      }

      return this.api.events().pipe(
        map((events): DraftAccess => {
          const event = events.find((entry) => entry.id === Number(id));
          if (!event)
            return { event: null, blocked: 'Cet événement est introuvable dans vos événements.' };
          if (event.status !== 'BROUILLON') {
            return { event, blocked: 'Seul un brouillon peut être modifié.' };
          }
          return { event };
        }),
      );
    },
  });

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(200), Validators.pattern(/\S/)]],
    description: ['', Validators.maxLength(4000)],
    category: ['CONCERT' as EventCategory, Validators.required],
    city: ['', [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)]],
    venue: ['', [Validators.required, Validators.maxLength(200), Validators.pattern(/\S/)]],
    eventDate: ['', Validators.required],
    salesOpenAt: ['', Validators.required],
    flashSale: [false],
    ticketCategories: this.fb.array([this.tier()]),
  });

  protected readonly totalSeats = toSignal(
    this.form.controls.ticketCategories.valueChanges.pipe(
      map((tiers) => tiers.reduce((total, tier) => total + (tier.capacity ?? 0), 0)),
    ),
    { initialValue: 0 },
  );

  protected readonly draftId = signal<number | null>(null);
  protected readonly savedPhotoUrl = signal<string | null>(null);
  protected readonly photoFile = signal<File | null>(null);
  protected readonly photoPreview = signal<string | null>(null);
  protected readonly photoError = signal('');
  protected readonly photoRemoved = signal(false);
  protected readonly saving = signal(false);
  protected readonly errors = signal<string[]>([]);

  constructor() {
    effect(() => {
      if (!this.access.hasValue()) return;
      const { event, blocked } = this.access.value();
      if (!blocked) untracked(() => this.fill(event));
    });

    effect((onCleanup) => {
      const file = this.photoFile();
      const url = file ? URL.createObjectURL(file) : null;
      this.photoPreview.set(url);
      if (url) onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  private tier(ticket?: EventDraft['ticketCategories'][number]) {
    return this.fb.group({
      code: [
        ticket?.code ?? '',
        [Validators.required, Validators.pattern(/^[A-Za-z0-9_-]{1,64}$/)],
      ],
      name: [
        ticket?.name ?? '',
        [Validators.required, Validators.maxLength(100), Validators.pattern(/\S/)],
      ],
      price: [
        ticket?.price ?? 150,
        [
          Validators.required,
          Validators.min(0.01),
          Validators.max(99999999.99),
          Validators.pattern(/^\d+(\.\d{1,2})?$/),
        ],
      ],
      numbered: [!!ticket?.seats?.length],
      existingSeats: this.fb.control(ticket?.seats ?? []),
      capacity: [
        ticket?.capacity ?? 100,
        [
          Validators.required,
          Validators.min(1),
          Validators.max(100000),
          Validators.pattern(/^\d+$/),
        ],
      ],
    });
  }

  private fill(event: EventDetail | null): void {
    this.draftId.set(event?.id ?? null);
    this.savedPhotoUrl.set(event?.coverPhotoUrl ?? null);
    this.photoFile.set(null);
    this.photoRemoved.set(false);
    this.photoError.set('');
    this.errors.set([]);
    this.form.controls.ticketCategories.clear();
    if (event) {
      for (const ticket of event.ticketCategories)
        this.form.controls.ticketCategories.push(this.tier(ticket));
    } else {
      this.form.controls.ticketCategories.push(
        this.tier({ code: 'STANDARD', name: 'Standard', price: 150, capacity: 100 }),
      );
    }
    this.form.reset({
      title: event?.title ?? '',
      description: event?.description ?? '',
      category: event?.category ?? 'CONCERT',
      city: event?.city ?? '',
      venue: event?.venue ?? '',
      eventDate: event?.eventDate.slice(0, 16) ?? '',
      salesOpenAt: event?.salesOpenAt.slice(0, 16) ?? '',
      flashSale: event?.flashSale ?? false,
      ticketCategories: this.form.controls.ticketCategories.getRawValue(),
    });
  }

  protected selectPhoto(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size === 0) {
      this.photoError.set('Choisissez une image JPEG ou PNG valide.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.photoError.set('La photo doit faire au plus 5 Mo.');
      return;
    }
    this.photoError.set('');
    this.photoRemoved.set(false);
    this.photoFile.set(file);
  }

  protected resetPhoto(removeSaved: boolean): void {
    this.photoFile.set(null);
    this.photoRemoved.set(removeSaved);
    this.photoError.set('');
  }

  protected invalidPreview(): void {
    this.resetPhoto(false);
    this.photoError.set('Impossible d’afficher cette image. Choisissez un autre fichier.');
  }

  protected addTier(): void {
    if (this.form.controls.ticketCategories.length < 20)
      this.form.controls.ticketCategories.push(this.tier());
  }

  protected removeTier(index: number): void {
    if (this.form.controls.ticketCategories.length > 1)
      this.form.controls.ticketCategories.removeAt(index);
  }

  protected async save(): Promise<void> {
    if (this.saving() || !this.access.hasValue() || this.access.value().blocked) return;
    this.form.markAllAsTouched();
    this.errors.set([]);
    if (this.form.invalid) {
      this.errors.set([
        'Vérifiez les champs signalés, notamment les dates, les tarifs et les capacités.',
      ]);
      return;
    }
    const values = this.form.getRawValue();
    const eventTime = serverInstant(values.eventDate);
    const salesTime = serverInstant(values.salesOpenAt);
    if (
      !Number.isFinite(eventTime) ||
      !Number.isFinite(salesTime) ||
      eventTime <= Date.now() ||
      salesTime > eventTime - 3_600_000
    ) {
      this.errors.set([
        'L’événement doit être à venir et les ventes doivent ouvrir au moins une heure avant.',
      ]);
      return;
    }
    if (
      new Set(values.ticketCategories.map((ticket) => ticket.code)).size !==
      values.ticketCategories.length
    ) {
      this.errors.set(['Chaque catégorie de billets doit avoir un code unique.']);
      return;
    }

    const ticketCategories = values.ticketCategories.map(
      ({ numbered, existingSeats, ...ticket }) => ({
        ...ticket,
        name: ticket.name.trim(),
        numbered,
        seats: numbered ? existingSeats.slice(0, ticket.capacity) : [],
      }),
    );
    // Reserve existing identifiers before expanding any category, so its new
    // numbers cannot collide with a seat from an older numbering plan.
    const seen = new Set(ticketCategories.flatMap((ticket) => ticket.seats));
    for (const ticket of ticketCategories) {
      if (!ticket.numbered) continue;
      for (let number = 1; ticket.seats.length < ticket.capacity; number++) {
        const seat = `${ticket.code}-${number}`;
        if (seen.has(seat)) continue;
        seen.add(seat);
        ticket.seats.push(seat);
      }
    }

    const draft: EventDraft = {
      ...values,
      title: values.title.trim(),
      city: values.city.trim(),
      venue: values.venue.trim(),
      ticketCategories: ticketCategories.map(({ code, name, price, capacity, seats }) => ({
        code,
        name,
        price,
        capacity,
        seats,
      })),
    };
    this.saving.set(true);
    try {
      const saved = await firstValueFrom(this.api.saveDraft(draft, this.draftId()));
      this.draftId.set(saved.id);
      this.savedPhotoUrl.set(saved.coverPhotoUrl ?? null);
      const photo = this.photoFile();
      try {
        if (photo) {
          await firstValueFrom(this.api.savePhoto(saved.id, photo));
        } else if (this.photoRemoved()) {
          await firstValueFrom(this.api.removePhoto(saved.id));
        }
      } catch (error) {
        const detail = error instanceof HttpErrorResponse ? error.error?.detail : undefined;
        this.errors.set([
          'Le brouillon a été enregistré. La modification de la photo a échoué.',
          typeof detail === 'string' ? detail : 'Réessayez ou choisissez un autre fichier.',
        ]);
        return;
      }
      await this.router.navigate(['/organizer/events'], { state: { draftSaved: true } });
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const fields = error.error?.errors;
        const messages =
          fields && typeof fields === 'object'
            ? Object.values(fields).filter((value): value is string => typeof value === 'string')
            : [];
        const detail: unknown = error.error?.detail;
        if (messages.length || typeof detail === 'string') {
          this.errors.set(messages.length ? messages : [detail as string]);
          return;
        }
      }
      this.errors.set(['Impossible d’enregistrer le brouillon. Réessayez dans un instant.']);
    } finally {
      this.saving.set(false);
    }
  }
}
