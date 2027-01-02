import { EventType } from '../models/event.model';
import { VenueType } from '../models/venue.model';

/** The big nights, a congress or festival and a concert: only the admin marks one, at a venue too
 * (see EventEditorFormStore.allowedKinds), and the map gives them a pin of their own (MapPinIcons),
 * the lists a ring and a pill (specialNightBadge). */
export type SpecialEventType = Extract<EventType, 'CONGRESS' | 'CONCERT'>;
export const SPECIAL_EVENT_TYPES: readonly SpecialEventType[] = ['CONGRESS', 'CONCERT'];

export function isSpecialEventType(type: EventType): type is SpecialEventType {
  return (SPECIAL_EVENT_TYPES as readonly EventType[]).includes(type);
}

/** The kinds that run over days, a congress: the editor asks for the day one ends on, and the lists
 * keep it every night to its last. Any other night (a concert too) is its one night, even ending past
 * dawn. */
const MULTI_DAY_EVENT_TYPES: readonly EventType[] = ['CONGRESS'];

export function spansDays(type: EventType): boolean {
  return MULTI_DAY_EVENT_TYPES.includes(type);
}

/** A night's kind as the nights' management asks for it and sums it up (the canvas's SerataNuova),
 * in the order the form shows it. RESTAURANT after the canvas's own: it isn't on the canvas, but
 * older nights have it. The map's legend has its own, shorter words (EVENT_TYPE_LABELS in map-pins.ts). */
export const EVENT_TYPE_CHOICES: { value: EventType; label: string }[] = [
  { value: 'EVENT', label: 'Social' },
  { value: 'SCHOOL', label: 'Scuola' },
  { value: 'CLUB', label: 'Discoteca' },
  { value: 'BAR', label: 'Bar' },
  { value: 'RESTAURANT', label: 'Ristorante' },
  { value: 'CONGRESS', label: 'Congresso / festival' },
  { value: 'CONCERT', label: 'Concerto' },
];

/** Every kind but the special ones, in the form's order: what an organizer picks from. */
export const REGULAR_EVENT_TYPES: readonly EventType[] = EVENT_TYPE_CHOICES.map((choice) => choice.value).filter(
  (type) => !isSpecialEventType(type),
);

/** The night's kind at a venue, taken from it and locked in the nights' form: the pin says what place it
 * is, a school's too, whatever is danced there. A venue has no EVENT (a social), but a generic place
 * (OTHER: a hall, a theatre, a square) most often holds one. */
export const EVENT_TYPE_OF_VENUE: Record<VenueType, EventType> = {
  CLUB: 'CLUB',
  BAR: 'BAR',
  RESTAURANT: 'RESTAURANT',
  SCHOOL: 'SCHOOL',
  OTHER: 'EVENT',
};

/** The kind of venue a night is at, for the venue's logo beside its name: EVENT_TYPE_OF_VENUE read backwards,
 * the lists carrying the night's kind alone. Null with no venue, and for a special night, whose kind is its
 * own and says nothing of the place. */
export function venueTypeOfNight(night: { eventType: EventType; venueName: string | null }): VenueType | null {
  if (!night.venueName) return null;
  const types = Object.keys(EVENT_TYPE_OF_VENUE) as VenueType[];
  return types.find((type) => EVENT_TYPE_OF_VENUE[type] === night.eventType) ?? null;
}
