import { EVENT_TYPE_LABELS } from '../../../core/config/map-pins';
import { EventType } from '../../../core/models/event.model';

/** A night's pin in words, for whoever proposes one: the map's, but the dancing couple is a social. */
export function pinKindLabel(kind: EventType): string {
  return kind === 'EVENT' ? 'Social' : EVENT_TYPE_LABELS[kind];
}
