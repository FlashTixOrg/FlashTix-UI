import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

let nextId = 0;

/** Asks to confirm a decision, with a written reason when the backend requires one. */
@Component({
  selector: 'app-decision-form',
  template: `
    <form class="stack" (submit)="submit($event, field)" (keydown.escape)="dismissed.emit()">
      <p id="{{ id }}-question">{{ question() }}</p>
      <div class="field" [hidden]="!needsReason()">
        <label for="{{ id }}-reason">Motif, visible par l’organisateur</label>
        <textarea
          #field
          id="{{ id }}-reason"
          rows="3"
          maxlength="255"
          [readOnly]="busy()"
          [attr.aria-invalid]="missing() ? true : null"
          [attr.aria-describedby]="missing() ? id + '-missing' : null"
          (input)="missing.set(false)"
        ></textarea>
        @if (missing()) {
          <p class="missing small" id="{{ id }}-missing" role="alert">Indiquez un motif.</p>
        }
      </div>
      <div class="row" role="group" [attr.aria-labelledby]="id + '-question'">
        <button class="btn" type="submit" [class.danger]="danger()" [disabled]="busy()">
          {{ busy() ? 'Envoi…' : confirmLabel() }}
        </button>
        <button class="btn btn-quiet" type="button" [disabled]="busy()" (click)="dismissed.emit()">
          Retour
        </button>
      </div>
    </form>
  `,
  styles: `
    :host {
      display: block;
      padding: var(--space-4);
      border-radius: var(--radius-control);
      background: var(--bg-sunken);
    }
    textarea {
      width: 100%;
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--line-strong);
      border-radius: 0.75rem;
      background: var(--bg-raised);
      color: inherit;
      font: inherit;
      resize: vertical;
    }
    [hidden] {
      display: none;
    }
    .btn {
      border-radius: 0.75rem;
      padding-inline: var(--space-4);
    }
    .danger:not(:disabled) {
      border-color: var(--danger);
      background: var(--danger);
      color: var(--bg);
    }
    .missing {
      color: var(--danger);
    }
  `,
})
export class DecisionForm {
  readonly question = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly needsReason = input(false);
  readonly danger = input(false);
  readonly busy = input(false);
  readonly confirmed = output<string>();
  readonly dismissed = output<void>();

  protected readonly id = `decision-${nextId++}`;
  protected readonly missing = signal(false);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() =>
      host
        .querySelector<HTMLElement>(this.needsReason() ? 'textarea' : 'button[type=submit]')
        ?.focus(),
    );
  }

  protected submit(event: Event, field: HTMLTextAreaElement): void {
    event.preventDefault();
    if (this.busy()) return;
    const reason = field.value.trim();
    if (this.needsReason() && !reason) {
      this.missing.set(true);
      field.focus();
      return;
    }
    this.confirmed.emit(reason);
  }
}
