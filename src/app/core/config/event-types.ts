import { EventType } from '../models/event.model';
import { VenueType } from '../models/venue.model';

/** The big nights, a congress or a festival: only the admin marks one, at a venue too (see
 * EventEditorFormStore.allowedKinds), and the map gives them a pin of their own (MapPinIcons). */
export type SpecialEventType = Extract<EventType, 'CONGRESS'>;
export type RegularEventType = Exclude<EventType, SpecialEventType>;
export const SPECIAL_EVENT_TYPES: readonly SpecialEventType[] = ['CONGRESS'];

export function isSpecialEventType(type: EventType): type is SpecialEventType {
  return (SPECIAL_EVENT_TYPES as readonly EventType[]).includes(type);
}

/** A night's kind as the nights' management asks for it and sums it up (the canvas's SerataNuova),
 * in the order the form shows it. RESTAURANT after the canvas's own: it isn't on the canvas, but
 * older nights have it. The map's legend has its own, shorter words (EVENT_TYPE_LABELS in map-pins.ts). */
export const EVENT_TYPE_CHOICES: { value: EventType; label: string }[] = [
  { value: 'EVENT', label: 'Serata / social' },
  { value: 'SCHOOL', label: 'Lezione o stage' },
  { value: 'CLUB', label: 'Club' },
  { value: 'BAR', label: 'Bar' },
  { value: 'RESTAURANT', label: 'Ristorante' },
  { value: 'CONGRESS', label: 'Congresso / festival' },
];

/** Every kind but the special ones, in the form's order: what an organizer picks from. */
export const REGULAR_EVENT_TYPES: readonly EventType[] = EVENT_TYPE_CHOICES.map((choice) => choice.value).filter(
  (type) => !isSpecialEventType(type),
);

/** The night's kind at a venue, taken from it and locked in the nights' form (a school's, only the
 * default: see SCHOOL_VENUE_EVENT_TYPES). A venue has no EVENT (a social), but a generic place
 * (OTHER: a hall, a theatre, a square) most often holds one. */
export const EVENT_TYPE_OF_VENUE: Record<VenueType, EventType> = {
  CLUB: 'CLUB',
  BAR: 'BAR',
  RESTAURANT: 'RESTAURANT',
  SCHOOL: 'SCHOOL',
  OTHER: 'EVENT',
};

/** A school holds lessons and socials alike: at one, the night is one of these two, picked by hand.
 * At any other venue the kind is the venue's (EVENT_TYPE_OF_VENUE). */
export const SCHOOL_VENUE_EVENT_TYPES: readonly EventType[] = ['EVENT', 'SCHOOL'];
