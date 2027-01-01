import { VenueProposalDto } from '../models/venue.model';
import { VENUE_TYPE_LABELS } from './map-pins';

/** The kinds of venue a user can propose (D13): OTHER isn't offered, the admin sets it. */
export type ProposedVenueType = VenueProposalDto['type'];

/** As the forms offer them («Non trovi il locale?» in the nights' editor and «Segnala un locale»), with
 * the map's labels and badges. */
export const PROPOSED_VENUE_CHOICES: { value: ProposedVenueType; label: string; pin: ProposedVenueType }[] = (
  ['SCHOOL', 'CLUB', 'BAR', 'RESTAURANT'] as const
).map((type) => ({ value: type, label: VENUE_TYPE_LABELS[type], pin: type }));

/** «Le tue segnalazioni» on the venues the user proposed (?vista=locali): where «Segnala un locale» lands. */
export const PROPOSED_VENUES_VIEW = { vista: 'locali' } as const;
