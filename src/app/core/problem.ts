import { HttpErrorResponse } from '@angular/common/http';

export const TURN_EXPIRED = 'Your turn has expired. Join the queue again to get a new one.';

/**
 * The backend has no error codes, only French sentences, so known ones are recognised by their text.
 * Anything unknown falls back to a message based on the status.
 */
const KNOWN: [RegExp, string][] = [
  [/Maximum \d+ billets/i, 'You can hold at most 4 tickets for one event. Check My bookings.'],
  [/Place déjà prise/i, 'Those tickets have just gone. Choose another tier or fewer tickets.'],
  [/ventes ne sont pas ouvertes/i, 'Sales are not open for this event.'],
  [/événement est terminé/i, 'This event is over.'],
  [/Jeton d'entrée/i, TURN_EXPIRED],
  [/pas une vente flash/i, 'This event has no queue. Go back to it and choose your tickets.'],
  [/adresse email/i, 'Your account has no email address. Add one, then reserve again.'],
  [/non payable/i, 'This hold can no longer be paid. Reserve again to get new tickets.'],
  [/paiement est en cours/i, 'Payment has started, so this booking can no longer be cancelled.'],
  [/Seule une commande en attente/i, 'Only a booking waiting for payment can be cancelled.'],
  [
    /Paiement indisponible/i,
    'The payment service is not answering. Try again: you can only be charged once.',
  ],
  [/catégorie de billets/i, 'That ticket tier no longer exists. Choose another one.'],
];

/** Resources may wrap the error they caught. */
function cause(error: unknown): unknown {
  return error instanceof Error && error.cause ? error.cause : error;
}

export function statusOf(thrown: unknown): number {
  const error = cause(thrown);
  return error instanceof HttpErrorResponse ? error.status : -1;
}

export function describeError(thrown: unknown): string {
  const error = cause(thrown);
  if (!(error instanceof HttpErrorResponse)) {
    return 'Something went wrong on this page. Reload it and try again.';
  }
  const detail: unknown = error.error?.detail;
  if (typeof detail === 'string') {
    const known = KNOWN.find(([pattern]) => pattern.test(detail));
    if (known) {
      return known[1];
    }
  }
  switch (error.status) {
    case 0:
    case 502:
    case 503:
    case 504:
      return 'FlashTix is not answering. Check your connection, then try again.';
    case 401:
      return 'Your session has ended. Sign in again.';
    case 403:
      return 'Your account is not allowed to do this. Use a client account.';
    case 404:
      return 'We could not find this. It may have been removed.';
    case 409:
      return 'This has changed since you opened it. Reload and try again.';
    default:
      return 'FlashTix could not complete this. Try again in a moment.';
  }
}
