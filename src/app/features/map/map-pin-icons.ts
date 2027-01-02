import type { DivIcon } from 'leaflet';
import { EventType } from '../../core/models/event.model';
import { VenueType } from '../../core/models/venue.model';
import { SpecialEventType, isSpecialEventType } from '../../core/config/event-types';
import {
  CONCERT_NOTE,
  CONGRESS_CONFETTI,
  PIN_COLORS,
  PIN_CROWN,
  PIN_CROWN_COLOR,
  PIN_CROWN_EDGE,
  PIN_CROWN_SEATS,
  PIN_GLYPH_PARTS,
  PIN_GLYPH_PIVOTS,
  PIN_GRADIENTS,
  PIN_HEADS,
  PIN_NIGHT,
  PIN_SHAPES,
  PIN_TYPES,
  VENUE_GLYPH_FIT,
  VENUE_GLYPH_PARTS,
  VENUE_PIN_COLORS,
  venueGlyphFill,
  venueGlyphPivot,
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

/** The paths every pin draws (each type's outline, head and glyph parts) and
 * the special kinds' gradients, declared once in the page and drawn by
 * reference (<use>): a city's night is a couple of hundred markers, and each
 * carrying its own copy of the paths was kilobytes of markup apiece. */
const SPRITE_ID = 'map-pin-sprite';
const shapeRef = (type: EventType) => `map-pin-shape-${type}`;
const headRef = (type: EventType) => `map-pin-head-${type}`;
const glyphRef = (type: EventType, part: number) => `map-pin-glyph-${type}-${part}`;
const paintRef = (type: EventType) => `map-pin-paint-${type}`;

function spriteMarkup(): string {
  const paths = PIN_TYPES.map(
    (type) =>
      `<path id="${shapeRef(type)}" d="${PIN_SHAPES[type]}"/><path id="${headRef(type)}" d="${PIN_HEADS[type]}"/>` +
      PIN_GLYPH_PARTS[type].map((d, i) => `<path id="${glyphRef(type, i)}" d="${d}"/>`).join(''),
  ).join('');
  const gradients = PIN_TYPES.map((type) => {
    const stops = PIN_GRADIENTS[type];
    return stops
      ? `<linearGradient id="${paintRef(type)}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${stops[0]}"/><stop offset="1" stop-color="${stops[1]}"/></linearGradient>`
      : '';
  }).join('');
  return `<defs>${paths}${gradients}</defs>`;
}

/** Puts the sprite in the page once. Not display: none, which would break the
 * gradients drawn from it; out of sight and of the accessibility tree. */
function ensureSprite(): void {
  if (document.getElementById(SPRITE_ID)) return;
  const sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sprite.id = SPRITE_ID;
  sprite.setAttribute('aria-hidden', 'true');
  sprite.setAttribute('focusable', 'false');
  sprite.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  sprite.innerHTML = spriteMarkup();
  document.body.appendChild(sprite);
}

/** The pins' running light and +N, styled from here rather than in
 * styles.css: only the map needs them, and the global stylesheet is on every
 * page's critical path (its budget is spent). In @layer components, with the
 * rest of the pins' styles there, so the cascade is the same.
 *
 * The light (CHASE): each type's outline as a mask, stroked 1.6 wide in a box
 * 2 units bigger each way than the pin's viewBox so the stroke isn't cut; in
 * it, a square centred on the head, wide enough to cover the box whatever its
 * turn, carrying a conic gradient, a white head with a fading tail, turned by
 * map-pin-spin (styles.css). Motion off, it isn't drawn.
 *
 * The +N: a small neon pill by the tip, right of the point, clear of the
 * crown and the LIVE tag; its edge in the pin's colour (the wrapper's), its
 * figure white. No glow: a blur on many pins costs every zoom. */
const PIN_STYLES_ID = 'map-pin-styles';

const PIN_STYLES =
  '.map-pin-light>.map-pin-chase{display:none;inset:auto;top:-6.25%;left:-8.333%;width:116.667%;height:93.75%;' +
  '-webkit-mask-size:100% 100%;mask-size:100% 100%;pointer-events:none}' +
  '.map-pin-chase i{position:absolute;top:-25%;left:-21.43%;width:142.86%;height:133.33%;' +
  'background:conic-gradient(transparent 0 326deg,rgba(255,255,255,.55) 346deg,#fff 353deg 359deg,transparent 360deg)}' +
  '@media (prefers-reduced-motion:no-preference){.map-pin-light>.map-pin-chase{display:block}' +
  '.map-pin-chase i{animation:map-pin-spin 3.2s linear infinite}}' +
  '.map-pin-more{position:absolute;top:24px;left:18px;display:inline-flex;align-items:center;justify-content:center;' +
  'min-width:18px;height:15px;box-sizing:border-box;padding:0 4px;border:1.5px solid;border-radius:999px;' +
  'background:#17112a;font:800 9px/1 var(--font-body);-webkit-text-fill-color:#fff}' +
  '.map-pin-wrap--special .map-pin-more{top:27px;left:20px}';

function ensurePinStyles(): void {
  if (document.getElementById(PIN_STYLES_ID)) return;
  const masks = PIN_TYPES.map((type) => {
    const svg =
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-2 -2 28 30'><path d='${PIN_SHAPES[type]}' ` +
      `fill='none' stroke='#000' stroke-width='1.6' stroke-linejoin='round'/></svg>`;
    const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    return `.map-pin-wrap--${type.toLowerCase()} .map-pin-chase{-webkit-mask-image:${url};mask-image:${url}}`;
  }).join('');
  const style = document.createElement('style');
  style.id = PIN_STYLES_ID;
  style.textContent = `@layer components{${PIN_STYLES}${masks}}`;
  document.head.appendChild(style);
}

/** A live pin's light, all of it rising from its tip (styled in styles.css):
 * the shockwave of its entrance, a beam, a glow pooling on the ground, three
 * rings with a ripple between them, sparks, and a white dot at the tip. At
 * rest only the glow, the first ring and the dot show; the rest is the full
 * effect — entering (MapPage.playIntro()) or zoomed in (CLOSE_ZOOM). The open
 * pin, live or not, gets all of it as its reward, with a flash going out from
 * its tip (the burst) and its pool of light opening wider. */
const LIGHT_FX = (open: boolean) => `<span class="map-pin-fx">
  ${open ? '<span class="map-pin-burst"></span>' : '<span class="map-pin-shock"></span>'}<span class="map-pin-beam"></span><span class="map-pin-glow"></span>
  <span class="map-pin-ripple"></span><span class="map-pin-ring"></span>
  <span class="map-pin-ring map-pin-ring--2"></span><span class="map-pin-ring map-pin-ring--3"></span>
  <span class="map-pin-spark map-pin-spark--1"></span><span class="map-pin-spark map-pin-spark--2"></span>
  <span class="map-pin-spark map-pin-spark--3"></span><span class="map-pin-tip"></span>
</span>`;

/** A light running round the pin's tube, like a worm along a neon sign: a
 * turning conic gradient, a bright head with a fading tail, seen only through
 * the outline's mask (PIN_STYLES). It's the gradient that turns, so the
 * compositor runs it; the mask stays put. On every pin but the open one, lit
 * whole, at every zoom. */
const CHASE = '<span class="map-pin-chase"><i></i></span>';

/** The LIVE tag on a live pin's shoulder, saying what the light means — it
 * stays with motion off. */
const LIVE_TAG = '<span class="map-pin-live-tag"><i class="live-dot"></i>LIVE</span>';

/** A congress's light, behind its head and always on, live or not: a warm
 * halo and a crown of neon rays turning, in its two colours. */
const CONGRESS_FX = '<span class="map-pin-head"><span class="map-pin-halo"></span><span class="map-pin-rays"></span></span>';

/** A concert's, behind its head the same way: the halo and three neon sound
 * waves going out from it in turn, while the pin beats (.map-pin-wrap--concert). */
const CONCERT_FX =
  '<span class="map-pin-head"><span class="map-pin-halo"></span><span class="map-pin-sound"></span>' +
  '<span class="map-pin-sound map-pin-sound--2"></span><span class="map-pin-sound map-pin-sound--3"></span></span>';

/** Fireworks over a congress's head every few seconds, with the pin's hop:
 * twelve neon sparks fanned upward (each turned its own way by its wrapper,
 * so the motion itself needs no variable), white-hot in its festival colours. */
const FIREWORKS = `<span class="map-pin-head map-pin-fireworks">${Array.from(
  { length: 12 },
  (_, i) =>
    `<span style="transform:rotate(${Math.round((i - 5.5) * 15)}deg)"><i class="${i % 3 === 1 ? 'map-pin-fw--far' : ''}" ` +
    `style="--c:${CONGRESS_CONFETTI[i % CONGRESS_CONFETTI.length]};animation-delay:${(i % 3) * 40}ms"></i></span>`,
).join('')}</span>`;

/** Four lit notes rising from a concert's head one after another, each
 * leaning its own way, in its stage lights. */
const NOTE_LIGHTS = ['#67e8f9', '#c4b5fd', '#22d3ee', '#a78bfa'];
const NOTES = `<span class="map-pin-head map-pin-notes">${(
  [
    [-24, 0],
    [18, 900],
    [-8, 1800],
    [28, 2700],
  ] as const
)
  .map(
    ([lean, delay], i) =>
      `<span style="transform:rotate(${lean}deg)"><span class="map-pin-note" style="--c:${NOTE_LIGHTS[i]};animation-delay:${delay}ms">` +
      `<svg viewBox="0 0 10 11"><path d="${CONCERT_NOTE}" fill="#fff" stroke="${NOTE_LIGHTS[i]}" stroke-width="0.8" paint-order="stroke"/></svg></span></span>`,
  )
  .join('')}</span>`;

/** Each special kind's own marks: behind its head and over it. Its motion
 * comes from its type's class (.map-pin-wrap--congress hops, --concert beats). */
const SPECIAL_MARKS: Record<SpecialEventType, { behind: string; over: string }> = {
  CONGRESS: { behind: CONGRESS_FX, over: FIREWORKS },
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
  constructor(private readonly L: typeof import('leaflet')) {
    ensureSprite();
    ensurePinStyles();
  }

  /** A pin in the Tubo look (canvas «Pines v2»): a neon sign of its type's
   * head — a coloured tube with a white-hot core round a smoked body, a second
   * tube inside, the glyph white-hot — glowing in its colour. Open, it lights
   * up whole (its body in its colour, the tube white, the glyph dark) and
   * lifts. Every moving piece is an HTML layer of its own (.map-pin-body: the
   * press and the entrance; -motion: float, hop, beat, the opening; -light:
   * the hum; -inner and -glyph: the inner tube's flicker and the glyph's
   * gesture), so the compositor runs them: nothing inside an svg moves.
   *
   * A venue's other nights at its spot (more, see MapPage.drawMarkers()) are
   * a +N by its tip, clear of the crown and the LIVE tag.
   *
   * A special night's pin (SPECIAL_EVENT_TYPES) takes its when (a congress's
   * days, "29 nov – 3 dic"; a concert's "12 dic · 21:30": specialPinLabel),
   * shown under its tip once it's open: everyone knows its kind from its pin,
   * and a chip at rest hid the pins around it. */
  event(
    eventType: EventType,
    live: boolean,
    selected: boolean,
    crowned: boolean,
    label: string | null = null,
    more = 0,
  ): DivIcon {
    const marks = isSpecialEventType(eventType) ? SPECIAL_MARKS[eventType] : null;
    const special = marks !== null;
    const chip = special && selected && label ? `<span class="map-pin-chip">${label}</span>` : '';
    const cacheKey =
      `${eventType}:${live ? 'live' : 'idle'}:${selected ? 'selected' : 'idle'}:${crowned ? 'crowned' : 'plain'}` +
      (chip ? `:${label}` : '') +
      (more > 0 ? `:+${more}` : '');
    const cached = this.eventIcons.get(cacheKey);
    if (cached) return cached;

    const gradient = PIN_GRADIENTS[eventType];
    // Its light: the gradient's first colour where it has one.
    const lit = gradient ? gradient[0] : PIN_COLORS[eventType];
    const paint = gradient ? `url(#${paintRef(eventType)})` : lit;
    const size = special ? SPECIAL_PIN : EVENT_PIN;
    const classes = [
      'map-pin-wrap',
      `map-pin-wrap--${eventType.toLowerCase()}`,
      live && 'map-pin-wrap--live',
      selected && 'map-pin-wrap--selected',
      crowned && 'map-pin-wrap--crowned',
      special && 'map-pin-wrap--special',
    ]
      .filter(Boolean)
      .join(' ');
    // The rays, the waves and the chip in the pin's own colours.
    const style = `color:${lit}` + (gradient ? `;--map-pin-from:${gradient[0]};--map-pin-to:${gradient[1]}` : '');
    const box = `viewBox="0 0 24 32" width="${size.width}" height="${size.height}"`;
    const shape = `href="#${shapeRef(eventType)}"`;
    // Inside the body's svg, so the crown moves, lights and drops in with it.
    // paint-order: the edge is stroked under the fill, which leaves one
    // outline around the body and the balls on its tips.
    const crown = crowned
      ? `<path d="${PIN_CROWN}" transform="${PIN_CROWN_SEATS[eventType]}" fill="${PIN_CROWN_COLOR}" stroke="${PIN_CROWN_EDGE}" stroke-width="1.6" stroke-linejoin="round" paint-order="stroke"/>`
      : '';
    // The body: the lit dot on the ground, the tube's glow (two wide faint
    // strokes under it: a blurred filter cost low-end phones every zoom), the
    // smoked body (lit whole when open), the tube over it (its own stroke:
    // under a see-through body it showed two-tone) and its white-hot core.
    const glow = selected
      ? ''
      : `<use ${shape} fill="none" stroke="${paint}" stroke-width="6" stroke-linejoin="round" opacity="0.14"/>` +
        `<use ${shape} fill="none" stroke="${paint}" stroke-width="4" stroke-linejoin="round" opacity="0.28"/>`;
    const body =
      `<svg ${box}><circle cx="12" cy="29.4" r="1.5" fill="${paint}"/>${glow}` +
      `<use ${shape} fill="${selected ? paint : PIN_NIGHT}" fill-opacity="${selected ? 1 : 0.7}"/>` +
      `<use ${shape} fill="none" stroke="${selected ? '#fff' : paint}" stroke-width="2.2" stroke-linejoin="round"/>` +
      (selected ? '' : `<use ${shape} fill="none" stroke="#fff" stroke-width="0.6" stroke-linejoin="round" opacity="0.95"/>`) +
      `${crown}</svg>`;
    const inner = selected
      ? ''
      : `<span class="map-pin-inner"><svg ${box}><use href="#${headRef(eventType)}" transform="translate(12 10.5) scale(0.8) translate(-12 -10.5)" fill="none" stroke="${paint}" stroke-width="0.9" opacity="0.9"/></svg></span>`;
    const glyphPaint = selected
      ? `fill="${PIN_NIGHT}"`
      : `fill="#fff" stroke="${lit}" stroke-width="1" stroke-linejoin="round" paint-order="stroke"`;
    const glyph = PIN_GLYPH_PARTS[eventType]
      .map(
        (_, i) =>
          `<span class="map-pin-glyph map-pin-glyph--${i}" style="transform-origin:${PIN_GLYPH_PIVOTS[eventType][i]}">` +
          `<svg ${box}><use href="#${glyphRef(eventType, i)}" ${glyphPaint}/></svg></span>`,
      )
      .join('');
    const icon = this.L.divIcon({
      className: 'map-pin',
      html:
        `<span class="${classes}" style="${style}">${marks?.behind ?? ''}${live || selected ? LIGHT_FX(selected) : ''}` +
        `<span class="map-pin-body"><span class="map-pin-motion"><span class="map-pin-light"><span class="map-pin-aura"></span>${body}${selected ? '' : CHASE}${inner}${glyph}</span></span></span>` +
        `${marks?.over ?? ''}${live ? LIVE_TAG : ''}${more > 0 ? `<span class="map-pin-more">+${more}</span>` : ''}${chip}</span>`,
      iconSize: [size.width, size.height],
      iconAnchor: [size.width / 2, size.height],
    });

    this.eventIcons.set(cacheKey, icon);
    return icon;
  }

  /** Round neon badge in the type's colour with its glyph — see VENUE_PIN_COLORS
   * (VenuePinIcon is the same drawing off the map: change both).
   * Selected, it opens as an event pin does: lit whole, its ring white and its
   * glyph dark, lifted off its light on the ground, the glyph making its
   * gesture. In the event pin's own layers and classes, so its motion is the
   * one in styles.css; .map-pin-wrap--venue fits them to the round badge. Only
   * the open one has layers and moves: a city's venues are still drawings. */
  venue(type: VenueType, selected: boolean): DivIcon {
    const cacheKey = `${type}:${selected ? 'selected' : 'idle'}`;
    const cached = this.venueIcons.get(cacheKey);
    if (cached) return cached;

    const color = VENUE_PIN_COLORS[type];
    const half = VENUE_PIN_SIZE / 2;
    const svg = (drawing: string) =>
      `<svg viewBox="0 0 24 24" width="${VENUE_PIN_SIZE}" height="${VENUE_PIN_SIZE}" overflow="visible" xmlns="http://www.w3.org/2000/svg">${drawing}</svg>`;
    const parts = VENUE_GLYPH_PARTS[type].map(
      (d, i) => `<path d="${d}" transform="${VENUE_GLYPH_FIT}" fill="${venueGlyphFill(type, i, selected)}"/>`,
    );
    const html = selected
      ? `<span class="map-pin-wrap map-pin-wrap--venue map-pin-wrap--${type.toLowerCase()} map-pin-wrap--selected" style="color:${color}">${LIGHT_FX(true)}` +
        `<span class="map-pin-body"><span class="map-pin-motion"><span class="map-pin-light"><span class="map-pin-aura"></span>` +
        svg(`<circle cx="12" cy="12" r="10.6" fill="${color}" stroke="#fff" stroke-width="2"/>`) +
        parts
          .map(
            (part, i) =>
              `<span class="map-pin-glyph map-pin-glyph--${i}" style="transform-origin:${venueGlyphPivot(type, i)}">${svg(part)}</span>`,
          )
          .join('') +
        `</span></span></span></span>`
      : svg(
          `<circle cx="12" cy="12" r="10.4" fill="none" stroke="${color}" stroke-width="4.4" opacity="0.25"/>` +
            `<circle cx="12" cy="12" r="10.4" fill="${PIN_NIGHT}" stroke="${color}" stroke-width="2"/>` +
            `<circle cx="12" cy="12" r="10.4" fill="none" stroke="#fff" stroke-width="0.6" opacity="0.95"/>${parts.join('')}`,
        );
    const icon = this.L.divIcon({
      className: 'venue-pin',
      html,
      iconSize: [VENUE_PIN_SIZE, VENUE_PIN_SIZE],
      iconAnchor: [half, half],
    });

    this.venueIcons.set(cacheKey, icon);
    return icon;
  }
}
