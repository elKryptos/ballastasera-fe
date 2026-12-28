import { EventDetailDto } from '../../../core/models/event.model';
import { VenueProposalDto } from '../../../core/models/venue.model';
import { reusedVenueNotice } from './reused-venue';

const NIGHT = { venue: { name: 'Salsa Point', address: 'Via Verdi 9, 20121 Milano' } } as EventDetailDto;
const proposed = (address: string) => ({ name: 'Salsa Point', address }) as VenueProposalDto;

describe('reusedVenueNotice', () => {
  it('says which address the night took when the venue was already waiting at another', () => {
    expect(reusedVenueNotice(proposed('Via Roma 1, Milano'), NIGHT)).toBe(
      '«Salsa Point» era già stato segnalato: abbiamo usato l\'indirizzo che avevamo, Via Verdi 9.',
    );
  });

  it('says nothing for the same address, however it was written', () => {
    expect(reusedVenueNotice(proposed('via verdi 9'), NIGHT)).toBeNull();
  });

  it('says nothing when no venue was added', () => {
    expect(reusedVenueNotice(null, NIGHT)).toBeNull();
  });
});
