import type { DivIcon } from 'leaflet';
import { EventType } from '../../core/models/event.model';
import { VenueType } from '../../core/models/venue.model';
import { SpecialEventType, isSpecialEventType } from '../../core/config/event-types';
import {
  PIN_COLORS,
  PIN_CROWN,
  PIN_CROWN_COLOR,
  PIN_CROWN_EDGE,
  PIN_CROWN_SEATS,
  PIN_GLYPHS,
  PIN_GRADIENTS,
  PIN_SHAPES,
  VENUE_PIN_COLORS,
  VENUE_PIN_GLYPHS,
} from '../../core/config/map-pins';

/** Big enough not to pass for the basemap's own transit and POI icons at
 * city zoom. The event pin is 3:4 like its viewBox; .map-pin-wrap and its
 * live marks in styles.css are sized to match. A special night's pin
 * (SPECIAL_EVENT_TYPES) is a tenth bigger, its rays doing the rest of
 * standing out: any bigger and at city zoom it hid its neighbours.
 * .map-pin-wrap--special. */
const EVENT_PIN = { width: 30, height: 40 };
const SPECIAL_PIN = { width: 33, height: 44 };
const VENUE_PIN_SIZE = 26;

/** A live pin's light, all of it rising from its tip (styled in styles.css):
 * the shockwave of its entrance, a beam, a glow pooling on the ground, three
 * rings with a ripple between them, sparks, and a white dot at the tip. At
 * rest only the glow, the first ring and the dot show; the rest is the full
 * effect — selected, entering (MapPage.playIntro()) or zoomed in (CLOSE_ZOOM). */
const LIVE_FX = `<span class="map-pin-fx">
  <span class="map-pin-shock"></span><span class="map-pin-beam"></span><span class="map-pin-glow"></span>
  <span class="map-pin-ripple"></span><span class="map-pin-ring"></span>
  <span class="map-pin-ring map-pin-ring--2"></span><span class="map-pin-ring map-pin-ring--3"></span>
  <span class="map-pin-spark map-pin-spark--1"></span><span class="map-pin-spark map-pin-spark--2"></span>
  <span class="map-pin-spark map-pin-spark--3"></span><span class="map-pin-tip"></span>
</span>`;

/** The LIVE tag on a live pin's shoulder, saying what the light means — it
 * stays with motion off. */
const LIVE_TAG = '<span class="map-pin-live-tag"><i class="live-dot"></i>LIVE</span>';

/** A congress's light, behind its head and always on, live or not: a warm
 * halo and a crown of rays turning. */
const CONGRESS_FX = '<span class="map-pin-head"><span class="map-pin-halo"></span><span class="map-pin-rays"></span></span>';

/** A concert's, behind its head the same way: the halo and three sound waves
 * going out from it in turn, while the pin beats (.map-pin-wrap--concert). */
const CONCERT_FX =
  '<span class="map-pin-head"><span class="map-pin-halo"></span><span class="map-pin-sound"></span>' +
  '<span class="map-pin-sound map-pin-sound--2"></span><span class="map-pin-sound map-pin-sound--3"></span></span>';

/** A note rising from a concert's head: an eighth note, 10 x 11. */
const NOTE = 'M6.2 0h1.2v8.6H6.2zM1.8 8.6a2.8 2.1 0 1 1 5.6 0a2.8 2.1 0 1 1-5.6 0zM7.4 0c1.2 1.6 2.6 2.4 2.2 4.6c-.4-1.2-1.2-1.8-2.2-2z';

/** Four notes rising from a concert's head one after another, each drifting
 * its own way (--dx) and tilting (--r), in white and its stage lights. From
 * behind the pin, like its halo: each shows as it rises out of the head. */
const NOTES = `<span class="map-pin-head map-pin-notes">${(
  [
    [-14, -20, '#fff', 0],
    [10, 18, '#67e8f9', 900],
    [-4, -10, '#c4b5fd', 1800],
    [16, 24, '#fff', 2700],
  ] as const
)
  .map(
    ([dx, r, color, delay]) =>
      `<svg viewBox="0 0 10 11" style="--dx:${dx}px;--r:${r}deg;animation-delay:${delay}ms"><path d="${NOTE}" fill="${color}"/></svg>`,
  )
  .join('')}</span>`;

/** Confetti popping out of a special pin's head, with the pin's hop, every
 * few seconds: each piece fanned upward its own way (--dx, --dy) and spun
 * (--r), in the pin's colours and the map's. */
const CONFETTI_COLORS = [...(PIN_GRADIENTS.CONGRESS ?? []), '#ffd166', PIN_COLORS.CLUB, PIN_COLORS.SCHOOL, '#fff'];
const CONFETTI = `<span class="map-pin-head map-pin-confetti">${Array.from({ length: 12 }, (_, i) => {
  const angle = ((-90 + (i - 5.5) * 16) * Math.PI) / 180;
  const reach = 22 + (i % 4) * 6;
  const spin = (i % 2 ? 1 : -1) * (160 + (i % 5) * 60);
  return (
    `<i style="--c:${CONFETTI_COLORS[i % CONFETTI_COLORS.length]};--dx:${Math.round(Math.cos(angle) * reach)}px;` +
    `--dy:${Math.round(Math.sin(angle) * reach)}px;--r:${spin}deg;animation-delay:${(i % 3) * 40}ms"></i>`
  );
}).join('')}</span>`;

/** Each special kind's own marks: behind its head, and over it. */
const SPECIAL_MARKS: Record<SpecialEventType, { behind: string; over: string }> = {
  CONGRESS: { behind: CONGRESS_FX, over: CONFETTI },
  CONCERT: { behind: CONCERT_FX, over: NOTES },
};

/** Leaflet icons for the map's markers, built once per look and then reused:
 * an unchanged state is the very same object, which is how MapPage's marker
 * sync tells a pin needs no setIcon(). Takes Leaflet in, since MapPage only
 * loads it in the browser (see ngAfterViewInit). Styled globally in
 * styles.css (.map-pin-wrap, .venue-pin): Leaflet renders markers outside
 * Angular's view. */
export class MapPinIcons {
  private readonly eventIcons = new Map<string, DivIcon>();
  private readonly venueIcons = new Map<string, DivIcon>();
  /** For the ids of a gradient pin's own <defs>: one set per icon. */
  private nextDefsId = 0;

  constructor(private readonly L: typeof import('leaflet')) {}

  /** A special night's pin (SPECIAL_EVENT_TYPES) takes its when (a congress's
   * days, "29 nov – 3 dic"; a concert's "12 dic · 21:30": specialPinLabel),
   * shown under its tip once it's open: everyone knows its kind from its pin,
   * and a chip at rest hid the pins around it. */
  event(eventType: EventType, live: boolean, selected: boolean, crowned: boolean, dates: string | null = null): DivIcon {
    const marks = isSpecialEventType(eventType) ? SPECIAL_MARKS[eventType] : null;
    const special = marks !== null;
    const chip = special && selected && dates ? `<span class="map-pin-chip">${dates}</span>` : '';
    const cacheKey =
      `${eventType}:${live ? 'live' : 'idle'}:${selected ? 'selected' : 'idle'}:${crowned ? 'crowned' : 'plain'}` +
      (chip ? `:${dates}` : '');
    const cached = this.eventIcons.get(cacheKey);
    if (cached) return cached;

    const color = PIN_COLORS[eventType];
    const gradient = PIN_GRADIENTS[eventType];
    const id = gradient ? `map-pin-defs-${this.nextDefsId++}` : null;
    // The body's paint: the gradient where the type has one.
    const paint = id ? `url(#${id})` : color;
    const size = special ? SPECIAL_PIN : EVENT_PIN;
    const classes = [
      'map-pin-wrap',
      live && 'map-pin-wrap--live',
      selected && 'map-pin-wrap--selected',
      crowned && 'map-pin-wrap--crowned',
      special && 'map-pin-wrap--special',
      eventType === 'CONCERT' && 'map-pin-wrap--concert',
    ].filter(Boolean).join(' ');
    // The rays and the chip in the pin's own gradient.
    const style = `color:${color}` + (gradient ? `;--map-pin-from:${gradient[0]};--map-pin-to:${gradient[1]}` : '');
    // A gleam crossing a gradient body now and then, kept inside its outline
    // by a clip of it. Not on the open pin's white body.
    const shines = id !== null && !selected;
    const defs = id && gradient
      ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${gradient[0]}"/><stop offset="1" stop-color="${gradient[1]}"/></linearGradient>` +
        (shines ? `<clipPath id="${id}-clip"><path d="${PIN_SHAPES[eventType]}"/></clipPath>` : '') +
        '</defs>'
      : '';
    const shine = shines ? `<g clip-path="url(#${id}-clip)"><path class="map-pin-shine" d="M-4 -2h4l-6 36h-4z" fill="#fff" opacity="0.35"/></g>` : '';
    // Inside the pin's own svg, so the crown hovers, drops in and glows with
    // it. paint-order: the edge is stroked under the fill, which leaves one
    // outline around the body and the balls on its tips.
    const crown = crowned
      ? `<path d="${PIN_CROWN}" transform="${PIN_CROWN_SEATS[eventType]}" fill="${PIN_CROWN_COLOR}" stroke="${PIN_CROWN_EDGE}" stroke-width="1.6" stroke-linejoin="round" paint-order="stroke"/>`
      : '';
    // Selected pin is drawn inverted (white body, outline and glyph in the type
    // colour): the one hollow pin among filled ones stands out on both basemaps
    // and still reads as its type. Live, it also plays the full effect. A
    // gradient body unselected is white-edged, so it stands off any tile.
    const shapeAttrs = selected
      ? `fill="#fff" stroke="${paint}" stroke-width="2" stroke-linejoin="round"`
      : `fill="${paint}"` + (gradient ? ' stroke="#fff" stroke-width="1.3" stroke-linejoin="round" paint-order="stroke"' : '');
    const glyphFill = selected ? paint : '#fff';
    const icon = this.L.divIcon({
      className: 'map-pin',
      html: `<span class="${classes}" style="${style}">
        ${marks?.behind ?? ''}
        ${live ? LIVE_FX : ''}
        <svg viewBox="0 0 24 32" width="${size.width}" height="${size.height}" xmlns="http://www.w3.org/2000/svg">
          ${defs}
          <path d="${PIN_SHAPES[eventType]}" ${shapeAttrs}/>
          ${shine}
          <path d="${PIN_GLYPHS[eventType]}" fill="${glyphFill}"/>
          ${crown}
        </svg>
        ${marks?.over ?? ''}
        ${live ? LIVE_TAG : ''}
        ${chip}
      </span>`,
      iconSize: [size.width, size.height],
      iconAnchor: [size.width / 2, size.height],
    });

    this.eventIcons.set(cacheKey, icon);
    return icon;
  }

  /** Round badge in the type's colour with its glyph — see VENUE_PIN_COLORS.
   * Selected, it's drawn inverted (white disc, ring and glyph in the type
   * colour), the same way a selected event pin stands out. */
  venue(type: VenueType, selected: boolean): DivIcon {
    const cacheKey = `${type}:${selected ? 'selected' : 'idle'}`;
    const cached = this.venueIcons.get(cacheKey);
    if (cached) return cached;

    const color = VENUE_PIN_COLORS[type];
    const half = VENUE_PIN_SIZE / 2;
    const icon = this.L.divIcon({
      className: selected ? 'venue-pin venue-pin--selected' : 'venue-pin',
      html: `<svg viewBox="0 0 24 24" width="${VENUE_PIN_SIZE}" height="${VENUE_PIN_SIZE}" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="11" fill="${selected ? '#fff' : color}" stroke="${selected ? color : '#fff'}" stroke-width="2"/>
        <path d="${VENUE_PIN_GLYPHS[type]}" fill="${selected ? color : '#fff'}"/>
      </svg>`,
      iconSize: [VENUE_PIN_SIZE, VENUE_PIN_SIZE],
      iconAnchor: [half, half],
    });

    this.venueIcons.set(cacheKey, icon);
    return icon;
  }
}
