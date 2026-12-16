import { HttpErrorResponse } from '@angular/common/http';
import { existingVenueId } from '../../core/utils/api-errors';
import { eventErrorMessage } from './event-management-errors';

function httpError(status: number, error: unknown): HttpErrorResponse {
  return new HttpErrorResponse({ status, error });
}

describe('eventErrorMessage', () => {
  it('tells an address the backend can\'t place from a date problem', () => {
    const message = eventErrorMessage(httpError(400, { details: 'Address not found' }));
    expect(message).toContain('Non troviamo questo indirizzo');
  });

  it('tells a venue of another city', () => {
    const message = eventErrorMessage(httpError(400, { details: 'Venue does not belong to the selected city' }));
    expect(message).toContain('in un\'altra città');
  });

  it('tells an end before the start, from its handler or from the validation', () => {
    expect(eventErrorMessage(httpError(400, { details: 'Date range is invalid' }))).toContain('finire dopo l\'inizio');
    expect(
      eventErrorMessage(httpError(400, { details: 'One or more fields are invalid', errors: { endAt: 'x' } })),
    ).toContain('finire dopo l\'inizio');
  });

  it('tells a start already gone', () => {
    const message = eventErrorMessage(
      httpError(400, { details: 'One or more fields are invalid', errors: { startAt: 'must be a future date' } }),
    );
    expect(message).toBe('La serata deve iniziare più avanti di adesso.');
  });

  it('falls back to a plain 400 when nothing is known', () => {
    expect(eventErrorMessage(httpError(400, { details: 'Something else' }))).toBe(
      'Controlla i dati della serata e riprova.',
    );
    expect(eventErrorMessage(httpError(400, null))).toBe('Controlla i dati della serata e riprova.');
  });

  it('keeps the other statuses as they were', () => {
    expect(eventErrorMessage(httpError(403, {}))).toContain('Non puoi modificare questa serata');
    expect(eventErrorMessage(httpError(404, {}))).toContain('non esiste più');
  });
});

describe('a proposed night\'s refusals', () => {
  const duplicate = httpError(409, { details: 'Venue already exists', errors: { existingVenueId: 'v9' } });

  it('reads the venue a new one duplicates, and says it was picked', () => {
    expect(existingVenueId(duplicate)).toBe('v9');
    expect(existingVenueId(httpError(409, { errors: { code: 'CITY_NOT_ACTIVE' } }))).toBeNull();
    expect(existingVenueId(httpError(400, { errors: { existingVenueId: 'v9' } }))).toBeNull();
    expect(eventErrorMessage(duplicate)).toContain('l\'abbiamo selezionato');
  });

  it('tells the nights\' limit from the venues\'', () => {
    const limit = (code: string) => httpError(429, { errors: { code, limit: '5' } });
    expect(eventErrorMessage(limit('PENDING_EVENTS_LIMIT'))).toContain('serate in attesa');
    expect(eventErrorMessage(limit('PENDING_VENUES_LIMIT'))).toContain('locali in attesa');
  });
});
