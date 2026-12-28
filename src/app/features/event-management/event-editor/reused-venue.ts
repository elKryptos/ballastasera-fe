import { EventDetailDto } from '../../../core/models/event.model';
import { VenueProposalDto } from '../../../core/models/venue.model';
import { addressPrimary } from '../../../core/utils/event-format';

/** What to tell whoever added a venue that was already waiting under that name: the backend keeps it as
 * it was (D14), so the night is at its address, not at the one just typed. Null when they're the same. */
export function reusedVenueNotice(proposed: VenueProposalDto | null, night: EventDetailDto): string | null {
  if (!proposed || !night.venue) return null;
  const used = addressPrimary(night.venue.address);
  if (used.toLowerCase() === addressPrimary(proposed.address).toLowerCase()) return null;
  return `«${night.venue.name}» era già stato segnalato: abbiamo usato l'indirizzo che avevamo, ${used}.`;
}
