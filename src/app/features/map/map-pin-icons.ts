import type { DivIcon } from 'leaflet';
import { EventType } from '../../core/models/event.model';
import { VenueType } from '../../core/models/venue.model';
import { isSpecialEventType } from '../../core/config/event-types';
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
import { SpecialPinChip } from './special-pin-chip';

/** Big enough not to pass for the basemap's own transit and POI icons at
 * city zoom. The event pin is 3:4 like its viewBox; .map-pin-wrap and its
 * live marks in styles.css are sized to match. A special night's pin
 * (SPECIAL_EVENT_TYPES) is a third bigger, to be seen from across the city:
 * .map-pin-wrap--special. */
const EVENT_PIN = { width: 30, height: 40 };
const SPECIAL_PIN = { width: 39, height: 52 };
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

/** A special night's light, behind its head and always on, live or not: a
 * warm halo and a crown of rays turning. */
const SPECIAL_FX = '<span class="map-pin-head"><span class="map-pin-halo"></span><span class="map-pin-rays"></span></span>';

/** Confetti popping out of a special pin's head, with the pin's hop, every
 * few seconds: each piece fanned upward its own way (--dx, --dy) and spun
 * (--r), in the pin's colours and the map's. */
const CONFETTI_COLORS = [...(PIN_GRADIENTS.CONGRESS ?? []), '#ffd166', PIN_COLORS.CLUB, PIN_COLORS.SCHOOL, '#fff'];
const CONFETTI = `<span class="map-pin-head map-pin-confetti">${Array.from({ length: 16 }, (_, i) => {
  const angle = ((-90 + (i - 7.5) * 13) * Math.PI) / 180;
  const reach = 34 + (i % 4) * 9;
  const spin = (i % 2 ? 1 : -1) * (160 + (i % 5) * 60);
  return (
    `<i style="--c:${CONFETTI_COLORS[i % CONFETTI_COLORS.length]};--dx:${Math.round(Math.cos(angle) * reach)}px;` +
    `--dy:${Math.round(Math.sin(angle) * reach)}px;--r:${spin}deg;animation-delay:${(i % 3) * 40}ms"></i>`
  );
}).join('')}</span>`;

/** For text and URLs from the payload going into a pin's markup. */
function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** The chip under a special pin's tip, its lines taking turns (one, if
 * that's all there is to say; the first, with motion off). */
function chipHtml(chip: SpecialPinChip): string {
  const faces = chip.going?.faces.map((url) => `<img src="${escapeHtml(url)}" alt="">`).join('') ?? '';
  const lines = [
    `<b>${escapeHtml(chip.kind)}</b> · ${escapeHtml(chip.dates)}`,
    chip.countdown && escapeHtml(chip.countdown),
    chip.going && `${faces ? `<span class="map-pin-chip-faces">${faces}</span>` : ''}${escapeHtml(chip.going.text)}`,
  ].filter(Boolean);
  return `<span class="map-pin-chip map-pin-chip--${lines.length}">${lines.map((line) => `<span>${line}</span>`).join('')}</span>`;
}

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

  /** A special night's pin (SPECIAL_EVENT_TYPES) takes its chip: what it
   * says is part of the look, so a new count or a day closer is a new icon. */
  event(eventType: EventType, live: boolean, selected: boolean, crowned: boolean, chip: SpecialPinChip | null = null): DivIcon {
    const special = isSpecialEventType(eventType);
    const cacheKey =
      `${eventType}:${live ? 'live' : 'idle'}:${selected ? 'selected' : 'idle'}:${crowned ? 'crowned' : 'plain'}` +
      (special && chip ? `:${JSON.stringify(chip)}` : '');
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
    ].filter(Boolean).join(' ');
    // The chip's background follows the pin's own gradient.
    const style = `color:${color}` + (gradient ? `;--map-pin-from:${gradient[0]};--map-pin-to:${gradient[1]}` : '');
    const defs = id && gradient
      ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${gradient[0]}"/><stop offset="1" stop-color="${gradient[1]}"/></linearGradient>` +
        `<clipPath id="${id}-clip"><path d="${PIN_SHAPES[eventType]}"/></clipPath></defs>`
      : '';
    // A gleam crossing a gradient body now and then, kept inside its outline.
    const shine = id ? `<g clip-path="url(#${id}-clip)"><path class="map-pin-shine" d="M-4 -2h4l-6 36h-4z" fill="#fff" opacity="0.35"/></g>` : '';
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
        ${special ? SPECIAL_FX : ''}
        ${live ? LIVE_FX : ''}
        <svg viewBox="0 0 24 32" width="${size.width}" height="${size.height}" xmlns="http://www.w3.org/2000/svg">
          ${defs}
          <path d="${PIN_SHAPES[eventType]}" ${shapeAttrs}/>
          ${selected ? '' : shine}
          <path d="${PIN_GLYPHS[eventType]}" fill="${glyphFill}"/>
          ${crown}
        </svg>
        ${special ? CONFETTI : ''}
        ${live ? LIVE_TAG : ''}
        ${special && chip ? chipHtml(chip) : ''}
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
