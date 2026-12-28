import { HttpErrorResponse } from '@angular/common/http';
import { requestErrorMessage } from '../../core/utils/organizer-request-errors';

/** What the backend's refusals mean for a night, when the 400s below don't say more: by status, and
 * the limits of the proposed nights by their code (429, D1 and D13). */
const EVENT_ERRORS: Record<number | string, string> = {
  400: 'Controlla i dati della serata e riprova.',
  403: 'Non puoi modificare questa serata: non è della tua pagina, o il locale scelto non è tuo.',
  404: 'La serata, il locale o la città scelta non esiste più.',
  EVENT_CHANGED:
    'La serata è stata modificata da chi l\'ha segnalata: ora vedi i dati nuovi. Ricontrollali e pubblica di nuovo.',
  VENUE_CHANGED:
    'Il locale è stato corretto da chi l\'ha segnalato: ora vedi i dati nuovi. Ricontrollali e pubblica di nuovo.',
  CITY_NOT_ACTIVE: 'La sua città non è ancora attiva: la serata si potrà pubblicare quando apre.',
  PENDING_EVENTS_LIMIT: 'Hai già tante serate in attesa: potrai segnalarne un\'altra appena ne controlliamo una.',
  PENDING_VENUES_LIMIT:
    'Hai già tanti locali in attesa: scegline uno dalla ricerca, o riprova appena ne controlliamo uno.',
};

/** The backend's own 400s and 409s on a night, by the `details` its handler writes. */
const DETAIL_ERRORS: Record<string, string> = {
  'Address not found':
    'Non troviamo questo indirizzo sulla mappa: scegli uno dei suggerimenti, o incolla le coordinate da «Il punto non è giusto?».',
  'Date range is invalid': 'La serata deve finire dopo l\'inizio.',
  'Venue does not belong to the selected city': 'Il locale scelto è in un\'altra città: controlla la città.',
  // The venue being added: EventEditor has picked the one already there.
  'Venue already exists': 'Questo locale c\'è già: l\'abbiamo selezionato. Controlla e invia di nuovo.',
};

/** The fields a refused validation names in `errors`, first match wins. */
const FIELD_ERRORS: Record<string, string> = {
  startAt: 'La serata deve iniziare più avanti di adesso.',
  endAt: 'La serata deve finire dopo l\'inizio.',
  price: 'Il prezzo non è valido: controllalo.',
  danceStyleIds: 'Scegli almeno uno stile.',
  address: 'L\'indirizzo è troppo lungo: massimo 150 caratteri.',
  'newVenue.address': 'L\'indirizzo è troppo lungo: massimo 150 caratteri.',
};

/** A 400 or a 409 told apart: by its handler's `details`, else by the first field its validation names. */
function detailMessage(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse) || (error.status !== 400 && error.status !== 409)) return null;
  const body = error.error;
  const byDetail = typeof body?.details === 'string' ? DETAIL_ERRORS[body.details] : undefined;
  if (byDetail) return byDetail;
  const field = Object.keys(body?.errors ?? {}).find((name) => name in FIELD_ERRORS);
  return field ? FIELD_ERRORS[field] : null;
}

/** The backend's error on a night, in the user's words. */
export function eventErrorMessage(error: unknown): string {
  return detailMessage(error) ?? requestErrorMessage(error, EVENT_ERRORS);
}
