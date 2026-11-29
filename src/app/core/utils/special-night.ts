import { isSpecialEventType } from '../config/event-types';
import { EVENT_TYPE_LABELS, PIN_GRADIENTS } from '../config/map-pins';
import { EventType } from '../models/event.model';
import { nightSpanLabel } from './event-filters';

/** How a special night (a congress, SPECIAL_EVENT_TYPES) stands out in a list without the map beside
 * it: its pin's gradient, which the card sets as --special-from and --special-to for .special-night
 * (its ring) and .special-night-pill (styles.css), and what the pill says. The pill stands for the
 * time on the card's first line: over days, its days are its when. */
export interface SpecialNightBadge {
  from: string;
  to: string;
  /** "Congresso": cut short in the pill on a narrow phone, never the days. */
  kind: string;
  /** "29 nov – 3 dic". */
  dates: string;
}

/** Null for any other night. */
export function specialNightBadge(event: { eventType: EventType; startAt: string; endAt: string }): SpecialNightBadge | null {
  const gradient = PIN_GRADIENTS[event.eventType];
  if (!isSpecialEventType(event.eventType) || !gradient) return null;
  return { from: gradient[0], to: gradient[1], kind: EVENT_TYPE_LABELS[event.eventType], dates: nightSpanLabel(event) };
}
