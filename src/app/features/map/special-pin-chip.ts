import { EVENT_TYPE_LABELS } from '../../core/config/map-pins';
import { EventCardDto } from '../../core/models/event.model';
import { nightCountdown, nightSpanLabel } from '../../core/utils/event-filters';
import { goingWords } from '../../core/utils/going-faces';

/** Faces on the chip: it's a pin's label, a few are enough to say people go. */
const CHIP_FACES = 3;

/** What a special night's pin says under its tip (MapPinIcons.event()), one line at a time:
 * what it is and when, how long until it starts, who's going. */
export interface SpecialPinChip {
  /** "Congresso". */
  kind: string;
  /** "12–14 dic". */
  dates: string;
  /** "Tra 13 giorni", "Domani", "Stasera"; null once it's started (the LIVE tag says it then). */
  countdown: string | null;
  /** "128 ci vanno" and the first few faces; null while nobody goes. */
  going: { text: string; faces: readonly string[] } | null;
}

export function specialPinChip(event: EventCardDto, now: number): SpecialPinChip {
  const count = event.goingCount;
  return {
    kind: EVENT_TYPE_LABELS[event.eventType],
    dates: nightSpanLabel(event),
    countdown: Date.parse(event.startAt) > now ? nightCountdown(event, now) : null,
    going: count > 0 ? { text: `${count} ${goingWords(count)}`, faces: (event.goingAvatars ?? []).slice(0, CHIP_FACES) } : null,
  };
}
