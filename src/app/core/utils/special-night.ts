import { isSpecialEventType, spansDays } from '../config/event-types';
import { EVENT_TYPE_LABELS, PIN_GRADIENTS } from '../config/map-pins';
import { EventType } from '../models/event.model';
import { nightSpanLabel } from './event-filters';
import { formatClock } from './event-format';

type SpecialNight = { eventType: EventType; startAt: string; endAt: string };

/** A pill's own wash where its pin's gradient is too deep for the pill's dark text at its size: a
 * concert's stage lights, lighter. Any other takes its pin's gradient. */
const PILL_WASHES: Partial<Record<EventType, readonly [string, string]>> = {
  CONCERT: ['#67e8f9', '#c4b5fd'],
};

/** How a special night (a congress or a concert, SPECIAL_EVENT_TYPES) stands out in a list without the
 * map beside it: its pin's gradient, which the card sets as --special-from and --special-to for
 * .special-night (its ring, styles.css), and its pill (SpecialNightPill). The pill stands for the
 * time on the card's first line, so it says when: a congress's days, a concert's hour. */
export interface SpecialNightBadge {
  from: string;
  to: string;
  /** "Congresso", "Concerto": cut short in the pill on a narrow phone, never its when. */
  kind: string;
  /** "29 nov – 3 dic" over days (spansDays), "21:30" for one night. */
  when: string;
  /** The pill's gradient: its pin's, or its own lighter one (PILL_WASHES). */
  pill: readonly [string, string];
}

/** Null for any other night. */
export function specialNightBadge(event: SpecialNight): SpecialNightBadge | null {
  const gradient = PIN_GRADIENTS[event.eventType];
  if (!isSpecialEventType(event.eventType) || !gradient) return null;
  return {
    from: gradient[0],
    to: gradient[1],
    kind: EVENT_TYPE_LABELS[event.eventType],
    when: spansDays(event.eventType) ? nightSpanLabel(event) : formatClock(event.startAt),
    pill: PILL_WASHES[event.eventType] ?? gradient,
  };
}

/** What a special night's open pin says under its tip: a congress its days ("29 nov – 3 dic"), a
 * concert its night and hour ("12 dic · 21:30"), the map having no day of its own. */
export function specialPinLabel(event: SpecialNight): string {
  return spansDays(event.eventType) ? nightSpanLabel(event) : `${nightSpanLabel(event)} · ${formatClock(event.startAt)}`;
}
