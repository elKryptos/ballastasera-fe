import { SPECIAL_EVENT_TYPES, SpecialEventType, isSpecialEventType, spansDays } from '../config/event-types';
import {
  EVENT_TYPE_LABELS,
  SPECIAL_GRADIENTS,
  SPECIAL_INKS,
  SPECIAL_LIGHTS,
  SPECIAL_PILL_GRADIENTS,
  SPECIAL_RINGS,
} from '../config/map-pins';
import { EventType } from '../models/event.model';
import { nightSpanLabel } from './event-filters';
import { formatClock } from './event-format';

type SpecialNight = { eventType: EventType; startAt: string; endAt: string | null };

/** Each special kind's look in a list, worked out once: what its card (or its Serate row) sets as its
 * style — its pin's gradient (--special-from, --special-to: its glow, its row's colours), its ring
 * (--special-ring, a conic gradient's stops), the ink on its gradient (--special-ink) and the lights of
 * its Ci vado reward (--special-lit-from, --special-lit-to) — and its pill's background. */
const LOOKS = Object.fromEntries(
  SPECIAL_EVENT_TYPES.map((type) => {
    const [from, to] = SPECIAL_GRADIENTS[type];
    const [pillFrom, pillTo] = SPECIAL_PILL_GRADIENTS[type];
    const [litFrom, litTo] = SPECIAL_LIGHTS[type];
    return [
      type,
      {
        style:
          `--special-from: ${from}; --special-to: ${to}; ` +
          `--special-ring: ${SPECIAL_RINGS[type]}; --special-ink: ${SPECIAL_INKS[type]}; ` +
          `--special-lit-from: ${litFrom}; --special-lit-to: ${litTo}`,
        pill: `linear-gradient(90deg, ${pillFrom}, ${pillTo})`,
      },
    ];
  }),
) as Record<SpecialEventType, { style: string; pill: string }>;

/** How a special night (a congress or a concert, SPECIAL_EVENT_TYPES) stands out in a list without the
 * map beside it: its look (LOOKS) on its card, ringed by .special-night (styles.css), and its pill
 * (SpecialNightPill), which stands for the time on the card's first line, so it says when: a
 * congress's days, a concert's hour. */
export interface SpecialNightBadge {
  type: SpecialEventType;
  /** "Congresso", "Concerto": cut short in the pill on a narrow phone, never its when. */
  kind: string;
  /** "29 nov – 3 dic" over days (spansDays), "21:30" for one night. */
  when: string;
  /** Its card's (or row's) style: its colours as custom properties. */
  style: string;
  /** Its pill's background. */
  pill: string;
}

/** Null for any other night. */
export function specialNightBadge(event: SpecialNight): SpecialNightBadge | null {
  const type = event.eventType;
  if (!isSpecialEventType(type)) return null;
  return {
    type,
    kind: EVENT_TYPE_LABELS[type],
    when: spansDays(type) ? nightSpanLabel(event) : formatClock(event.startAt),
    ...LOOKS[type],
  };
}

/** What a special night's open pin says under its tip: a congress its days ("29 nov – 3 dic"), a
 * concert its night and hour ("12 dic · 21:30"), the map having no day of its own. */
export function specialPinLabel(event: SpecialNight): string {
  return spansDays(event.eventType) ? nightSpanLabel(event) : `${nightSpanLabel(event)} · ${formatClock(event.startAt)}`;
}
