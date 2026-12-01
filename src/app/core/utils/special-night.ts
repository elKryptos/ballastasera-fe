import { SpecialEventType, isSpecialEventType, spansDays } from '../config/event-types';
import { EVENT_TYPE_LABELS, SPECIAL_GRADIENTS, SPECIAL_PILL_GRADIENTS, SPECIAL_RINGS } from '../config/map-pins';
import { EventType } from '../models/event.model';
import { nightSpanLabel } from './event-filters';
import { formatClock } from './event-format';

type SpecialNight = { eventType: EventType; startAt: string; endAt: string };

/** How a special night (a congress or a concert, SPECIAL_EVENT_TYPES) stands out in a list without the
 * map beside it: its pin's gradient, which the row sets as --special-from and --special-to for its
 * colours and glow, its ring (--special-ring, .special-night in styles.css), and its pill
 * (SpecialNightPill). The pill
 * stands for the time on the card's first line, so it says when: a congress's days, a concert's
 * hour. */
export interface SpecialNightBadge {
  type: SpecialEventType;
  from: string;
  to: string;
  /** "Congresso", "Concerto": cut short in the pill on a narrow phone, never its when. */
  kind: string;
  /** "29 nov – 3 dic" over days (spansDays), "21:30" for one night. */
  when: string;
  /** The pill's gradient (SPECIAL_PILL_GRADIENTS). */
  pill: readonly [string, string];
  /** Its ring's colours, a conic gradient's stops (SPECIAL_RINGS), which the card sets as
   * --special-ring. */
  ring: string;
}

/** Null for any other night. */
export function specialNightBadge(event: SpecialNight): SpecialNightBadge | null {
  const type = event.eventType;
  if (!isSpecialEventType(type)) return null;
  const [from, to] = SPECIAL_GRADIENTS[type];
  return {
    type,
    from,
    to,
    kind: EVENT_TYPE_LABELS[type],
    when: spansDays(type) ? nightSpanLabel(event) : formatClock(event.startAt),
    pill: SPECIAL_PILL_GRADIENTS[type],
    ring: SPECIAL_RINGS[type],
  };
}

/** What a special night's open pin says under its tip: a congress its days ("29 nov – 3 dic"), a
 * concert its night and hour ("12 dic · 21:30"), the map having no day of its own. */
export function specialPinLabel(event: SpecialNight): string {
  return spansDays(event.eventType) ? nightSpanLabel(event) : `${nightSpanLabel(event)} · ${formatClock(event.startAt)}`;
}
