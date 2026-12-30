import { Pipe, PipeTransform } from '@angular/core';

const money = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const day = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Amounts are in Moroccan dirhams everywhere in the backend. */
@Pipe({ name: 'mad' })
export class MadPipe implements PipeTransform {
  transform(amount: number): string {
    return `${money.format(amount)}\u00a0MAD`;
  }
}

/** Shows a zoneless backend date as written: it is the local time at the venue. */
@Pipe({ name: 'when' })
export class WhenPipe implements PipeTransform {
  transform(value: string | null): string {
    if (!value) {
      return 'Date to be confirmed';
    }
    const date = new Date(value);
    return `${day.format(date)} at ${time.format(date)}`;
  }
}

const jour = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const dirhams = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** French version of `mad`: a comma there is the decimal mark. */
@Pipe({ name: 'montant' })
export class MontantPipe implements PipeTransform {
  transform(amount: number): string {
    return `${dirhams.format(amount)}\u00a0MAD`;
  }
}

/** French version of `when`, for the administrator pages. */
@Pipe({ name: 'quand' })
export class QuandPipe implements PipeTransform {
  transform(value: string | null): string {
    if (!value) {
      return 'Date à confirmer';
    }
    const date = new Date(value);
    return `${jour.format(date)} à ${heure.format(date)}`;
  }
}

/** 65 -> "1:05", 3 700 -> "1:01:40", above two days -> "3 days". */
export function formatLeft(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86_400);
  if (days >= 2) {
    return `${days} days`;
  }
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}
