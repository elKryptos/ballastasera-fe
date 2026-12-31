import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DIRECTIONS_PATH, HEART_PATH } from '../../../core/config/icons';
import { EVENT_TYPE_LABELS, PIN_COLORS, PIN_GRADIENTS } from '../../../core/config/map-pins';
import { EventCardDto } from '../../../core/models/event.model';
import {
  addressPrimary,
  addressTown,
  eventBadge,
  formatClock,
  googleMapsUrl,
  isLiveAt,
} from '../../../core/utils/event-format';
import { nightShortLabel } from '../../../core/utils/event-filters';
import { formatDistance } from '../../../core/utils/geo';
import { injectFacesSeenBy } from '../../../core/utils/going-faces';
import { EventPinIcon } from '../../../shared/event-filters/pin-icons';
import { EventPlace } from '../../../shared/event-place/event-place';
import { EventPrice } from '../../../shared/event-price/event-price';
import { GoingFaces } from '../../../shared/going-faces/going-faces';
import { LiveBadge } from '../../../shared/live-badge/live-badge';
import { SubmitterCredit } from '../../../shared/submitter-credit/submitter-credit';

/** The tapped pin's event, in the map's bottom sheet (MapSheet).
 * Presentational only: MapPage owns the selection and the Parteciperò/Mi
 * piace state, and reacts to the outputs below. Title and flyer lead to the
 * event's page; "Portami lì" opens Google Maps directions. */
@Component({
  selector: 'app-event-map-card',
  imports: [RouterLink, EventPinIcon, EventPlace, EventPrice, GoingFaces, LiveBadge, SubmitterCredit],
  templateUrl: './event-map-card.html',
})
export class EventMapCard {
  readonly event = input.required<EventCardDto>();
  /** Clock tick from MapPage — drives the LIVE badge and the countdowns. The
  app is zoneless, so reading Date.now() in the template would never
  refresh on its own. */
  readonly now = input.required<number>();
  readonly going = input(false);
  readonly liked = input(false);
  /** From the visitor's position, once "Intorno a me" found it. */
  readonly distanceKm = input<number | null>(null);
  /** Every night at the event's spot, this one among them, soonest first
   * (MapPage.selectedSpotNights): the venue's pin shows one of them, so its
   * card lists them all. Empty for a venue's only night. */
  readonly spotNights = input<EventCardDto[]>([]);

  readonly closed = output<void>();
  /** Another night of the spot, picked from its row: MapPage opens it. */
  readonly nightPicked = output<EventCardDto>();
  readonly goingToggled = output<void>();
  readonly likeToggled = output<void>();

  protected readonly heart = HEART_PATH;
  protected readonly directions = DIRECTIONS_PATH;

  /** Who's going, the visitor first once they are. */
  protected readonly faces = injectFacesSeenBy(this.event, this.going);

  /** "Live · dalle 22:30", "Inizia tra 12 min", or "Stasera · 22:30". */
  protected readonly status = computed(() => {
    const event = this.event();
    const now = this.now();
    const badge = eventBadge(event, now);
    if (badge) return { tone: badge.live ? ('live' as const) : ('soon' as const), text: badge.text };
    return { tone: 'plain' as const, text: `${nightShortLabel(event, now)} · ${formatClock(event.startAt)}` };
  });

  /** "Discoteca · Via Roma 12", under the venue's name. */
  protected readonly placeLine = computed(() => {
    const event = this.event();
    return `${EVENT_TYPE_LABELS[event.eventType]} · ${addressPrimary(event.address)}`;
  });
  /** "Pioltello", under the street. */
  protected readonly town = computed(() => addressTown(this.event().address));
  /** "1,2 km", at the end of that line. */
  protected readonly distance = computed(() => {
    const km = this.distanceKm();
    return km === null ? null : formatDistance(km);
  });

  protected readonly directionsUrl = computed(() => googleMapsUrl(this.event().address));

  /** "Altre serate qui": each night's when ("Stasera · 23:00", "Dom 14 dic ·
   * 21:30"), its type where it isn't the spot's usual one (a concert at a
   * club), LIVE once underway, and a dot in its pin's colour. */
  protected readonly nights = computed(() => {
    const nights = this.spotNights();
    if (nights.length < 2) return [];
    const now = this.now();
    const usual = nights[0].eventType;
    return nights.map((night) => ({
      event: night,
      label:
        `${nightShortLabel(night, now)} · ${formatClock(night.startAt)}` +
        (night.eventType === usual ? '' : ` · ${EVENT_TYPE_LABELS[night.eventType]}`),
      live: isLiveAt(night, now),
      color: PIN_GRADIENTS[night.eventType]?.[0] ?? PIN_COLORS[night.eventType],
    }));
  });
}
