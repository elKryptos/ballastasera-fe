import { EventType } from '../models/event.model';
import { VenueType } from '../models/venue.model';
import { SpecialEventType } from './event-types';

/** Fallback view when there's no city yet to centre on: Milano, zoomed to city level. */
export const MILAN_CENTER: [number, number] = [45.46611, 9.1867];
export const MILAN_DEFAULT_ZOOM = 11;

/** Pin colour per EventType, reusing the brand accents from styles.css so every
 * map surface (the real map, the landing teaser) stays inside the same palette. */
export const PIN_COLORS: Record<EventType, string> = {
  EVENT: '#ff4d6d', // rose
  SCHOOL: '#8b5cf6', // violet
  CLUB: '#2dd4bf', // mint
  BAR: '#ffa24c', // amber
  RESTAURANT: '#d0533a', // brick red, the design's "Cena con baile"
  CONGRESS: '#ff3d9a', // magenta, where its gradient starts (SPECIAL_GRADIENTS)
  CONCERT: '#22d3ee', // stage-light cyan: its live light and its sound waves (its body is SPECIAL_GRADIENTS')
};

/** The special kinds' pin bodies, a gradient (top left to bottom right)
 * instead of their flat PIN_COLORS, which stays their colour for the rest: the
 * live light, the rays. Off the brand accents on purpose: no other pin may
 * look like a special night's. One for every special kind, the compiler sees
 * to it; also their glow in the lists and their colours in Serate's rows
 * (specialNightBadge: app-swipe-row in styles.css, GoBurst, SpecialSign). */
export const SPECIAL_GRADIENTS: Record<SpecialEventType, readonly [string, string]> = {
  CONGRESS: ['#ff3d9a', '#ff9f1c'],
  // Stage lights, cyan into violet: deep enough for the white glyph on both ends.
  CONCERT: ['#0891b2', '#7c3aed'],
};

/** The types whose pin body is a gradient (SPECIAL_GRADIENTS), by any type. */
export const PIN_GRADIENTS: Partial<Record<EventType, readonly [string, string]>> = SPECIAL_GRADIENTS;

/** A concert's stage lights, lighter: its pill's wash (dark text reads on it, not on its pin's
 * gradient) and, with white, the notes rising from its pin and its row. */
export const CONCERT_LIGHTS = ['#67e8f9', '#c4b5fd'] as const;
export const CONCERT_NOTE_COLORS = ['#ffffff', ...CONCERT_LIGHTS];

/** The party's gold: a congress's confetti and fireworks, the sblocco's sparks, the heart's burst. */
export const PARTY_GOLD = '#ffd166';

/** A special night's lights in its Ci vado reward (GoBurst): its flash, waves, beams and «CI VAI!».
 * Its pin's gradient where that's bright already; a concert's body is deep (for its white glyph) and
 * lit its reward dimly on a dark card, so it gets its stage lights at full strength. */
export const SPECIAL_LIGHTS: Record<SpecialEventType, readonly [string, string]> = {
  CONGRESS: SPECIAL_GRADIENTS.CONGRESS,
  CONCERT: [PIN_COLORS.CONCERT, '#a78bfa'],
};

/** What ink reads on each special kind's gradient (its ✓ badge in Serate). */
export const SPECIAL_INKS: Record<SpecialEventType, string> = {
  CONGRESS: '#1b1819',
  CONCERT: '#ffffff',
};

/** A special night's pill in the lists (SpecialNightPill): its pin's gradient, or lighter where the
 * pill's dark text wouldn't read on it. */
export const SPECIAL_PILL_GRADIENTS: Record<SpecialEventType, readonly [string, string]> = {
  CONGRESS: SPECIAL_GRADIENTS.CONGRESS,
  CONCERT: CONCERT_LIGHTS,
};

/** A congress's festival colours: its gradient, gold, and the map's mint and violet. Its ring; with
 * white, its confetti on its pin, by its pill and over its row. */
const CONGRESS_FESTIVAL = [...SPECIAL_GRADIENTS.CONGRESS, PARTY_GOLD, PIN_COLORS.CLUB, PIN_COLORS.SCHOOL];
export const CONGRESS_CONFETTI = [...CONGRESS_FESTIVAL, '#ffffff'];

/** A special night's ring in the lists, round its card and its Serate row (a conic gradient's stops,
 * back to the first): a congress's festival colours, so it never passes for the rose and gold ring of
 * any night one goes to; a concert's stage lights. */
export const SPECIAL_RINGS: Record<SpecialEventType, string> = {
  CONGRESS: [...CONGRESS_FESTIVAL, CONGRESS_FESTIVAL[0]].join(', '),
  CONCERT: [...SPECIAL_GRADIENTS.CONCERT, SPECIAL_GRADIENTS.CONCERT[0]].join(', '),
};

/** An eighth note, in a 10 x 11 box: what rises from a concert's pin and from its row. */
export const CONCERT_NOTE =
  'M6.2 0h1.2v8.6H6.2zM1.8 8.6a2.8 2.1 0 1 1 5.6 0a2.8 2.1 0 1 1-5.6 0zM7.4 0c1.2 1.6 2.6 2.4 2.2 4.6c-.4-1.2-1.2-1.8-2.2-2z';

/** A congress's burst from its top ray round its right side to the foot of its bottom ray, and from
 * the other foot up its left side: the burst and its pin share them, each with its own bottom. */
const BURST_RIGHT =
  'M12 -0.3L14.48 2.23L17.9 1.28L18.79 4.71L22.22 5.6L21.27 9.02L23.8 11.5L21.27 13.98L22.22 17.4L18.79 18.29L17.9 21.72';
const BURST_LEFT = 'L6.1 21.72L5.21 18.29L1.78 17.4L2.73 13.98L0.2 11.5L2.73 9.02L1.78 5.6L5.21 4.71L6.1 1.28L9.52 2.23z';

/** A congress's 12-point burst, its pin's head (PIN_SHAPES swaps its bottom ray for the point), centred
 * on (12, 11.5): also its sign by its pill in Serate (SpecialSign). */
export const CONGRESS_BURST = `${BURST_RIGHT}L14.48 20.77L12 23.3L9.52 20.77${BURST_LEFT}`;

/** Rounded square on a point: the bar's outline, and the restaurant's. */
const PIN_SHAPE_SQUARE =
  'M4 0h16a4 4 0 0 1 4 4v14a4 4 0 0 1-1.2 2.9L12 32 1.2 20.9A4 4 0 0 1 0 18V4a4 4 0 0 1 4-4z';

/** Outer pin outline per EventType — colour alone isn't enough to distinguish
 * them (colourblindness, greyscale printouts), so the shape itself changes too.
 * Six outlines for seven types, so the map doesn't turn into a catalogue of
 * shapes: a restaurant shares the bar's, a place to sit like it, and is told
 * apart by its glyph. Each path fills a 24x32 viewBox, tip at (12, 32), and
 * is one outline, never pieces laid over each other: the open pin strokes its
 * outline over a white body, where each piece's own edge would show inside. */
export const PIN_SHAPES: Record<EventType, string> = {
  // Classic teardrop.
  EVENT: 'M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20c0-6.6-5.4-12-12-12z',
  // Shield.
  SCHOOL: 'M12 0 1 4v9c0 9.4 6.3 15.8 11 19 4.7-3.2 11-9.6 11-19V4z',
  // Hexagon on a point.
  CLUB: 'M12 0 23 7v14L12 32 1 21V7z',
  BAR: PIN_SHAPE_SQUARE,
  RESTAURANT: PIN_SHAPE_SQUARE,
  // A 12-point burst on a point, its top ray just past the viewBox: CONGRESS_BURST with its bottom ray
  // swapped for the point, which leaves the burst where its sides cross its edges.
  CONGRESS: `${BURST_RIGHT}L15.34 21.01L12 32L8.66 21.01${BURST_LEFT}`,
  // A record on a thin point (the canvas «Pines en vivo»'s "Vinilo"): round where the congress is
  // spiked, so the two special pins don't pass for each other, in grey too. The record is a circle on
  // (12, 11.5), r 11.5; the point leaves it where its sides cross it.
  CONCERT: 'M12 32 14.9 22.63A11.5 11.5 0 1 0 9.1 22.63z',
};

/** Inner glyph per EventType, drawn in white centred around (12, 12). One
 * path each, so every surface draws it the same way (a single <path>): what
 * the design draws in the pin's colour over the white — the disco ball's
 * seams, the olive — is a gap in the path instead, which shows the pin's body
 * through it, white on a selected (inverted) pin. */
export const PIN_GLYPHS: Record<EventType, string> = {
  // A couple dancing, holding hands, his other arm raised.
  EVENT:
    'M7.6 6.6a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0zM13.2 6.6a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0z' +
    'M9.3 8.9 12 15.8H6.6zM13.8 8.9h2.15l1.48-1.87a.6.6 0 0 1 .94.74L16 10.77v5.13h-2.2V11l-3.16.2a.6.6 0 0 1-.08-1.2l3.24-.2z',
  // Graduation cap.
  SCHOOL: 'M12 6.5 5 9.5l7 3 7-3zm-4.5 5.2V15c0 1.1 2 2 4.5 2s4.5-.9 4.5-2v-3.3L12 14z',
  // Disco ball on its string, with a sparkle (a music note passed for a
  // concert). The ball is drawn as its facets: the seams are the gaps.
  CLUB:
    'M11.4 4.6h1.2v2.15h-1.2z' +
    'M13.15 7.33A5 5 0 0 1 16.58 10.2L14.37 10.2A2.55 5.45 0 0 0 13.15 7.33z' +
    'M10.85 7.33A2.55 5.45 0 0 0 9.63 10.2L7.42 10.2A5 5 0 0 1 10.85 7.33zM10.52 10.2A1.65 4.55 0 0 1 13.48 10.2z' +
    'M14.49 11L16.85 11A5 5 0 0 1 16.98 11.8L14.54 11.8A2.55 5.45 0 0 0 14.49 11z' +
    'M7.15 11L9.51 11A2.55 5.45 0 0 0 9.46 11.8L7.02 11.8A5 5 0 0 1 7.15 11z' +
    'M10.41 11L13.59 11A1.65 4.55 0 0 1 13.64 11.8L10.36 11.8A1.65 4.55 0 0 1 10.41 11z' +
    'M14.54 12.6L16.98 12.6A5 5 0 0 1 16.85 13.4L14.49 13.4A2.55 5.45 0 0 0 14.54 12.6z' +
    'M7.02 12.6L9.46 12.6A2.55 5.45 0 0 0 9.51 13.4L7.15 13.4A5 5 0 0 1 7.02 12.6z' +
    'M10.36 12.6L13.64 12.6A1.65 4.55 0 0 1 13.59 13.4L10.41 13.4A1.65 4.55 0 0 1 10.36 12.6z' +
    'M14.37 14.2L16.58 14.2A5 5 0 0 1 13.15 17.07A2.55 5.45 0 0 0 14.37 14.2z' +
    'M7.42 14.2L9.63 14.2A2.55 5.45 0 0 0 10.85 17.07A5 5 0 0 1 7.42 14.2zM10.52 14.2L13.48 14.2A1.65 4.55 0 0 1 10.52 14.2z' +
    'M18.2 5.2l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z',
  // Cocktail glass with an olive (wound the other way: a hole).
  BAR: 'M7 6h10l-4 5.3V15h2v1H9v-1h2v-3.7zM13.5 7.6a1 1 0 1 0 2 0a1 1 0 1 0-2 0z',
  // Fork and knife.
  RESTAURANT:
    'M7.6 5.8v4a1.6 1.6 0 0 0 1.2 1.6V17h1.4v-5.6A1.6 1.6 0 0 0 11.4 9.8v-4h-.9v3.4h-.6V5.8h-.9v3.4h-.6V5.8z' +
    'M15.4 5.8c1.9 1 2.1 4.4 1.1 6.4V17h-1.4z',
  // A star.
  CONGRESS: 'M12 6.2L13.41 9.86L17.33 10.07L14.28 12.54L15.29 16.33L12 14.2L8.71 16.33L9.72 12.54L6.67 10.07L10.59 9.86z',
  // Two beamed eighth notes, the note the club's pin left for it. All of it wound the same way, so
  // the stems over the heads stay filled.
  CONCERT:
    'M9.6 7.4L17.6 5.6V7.8L9.6 9.6z' +
    'M9.6 7.4h1.3v8.2h-1.3zM16.3 5.9h1.3v8.3h-1.3z' +
    'M5.7 15.6a2.6 1.9 0 1 1 5.2 0a2.6 1.9 0 1 1-5.2 0zM12.4 14.2a2.6 1.9 0 1 1 5.2 0a2.6 1.9 0 1 1-5.2 0z',
};

/** A crown for the pin of an event singled out on the map (see
 * CROWNED_ORGANIZER_INSTAGRAMS): gold, dark-edged so it stands off every pin
 * colour and both basemaps. One path, drawn upwards from the middle of its
 * base at (0, 0) — PIN_CROWN_SEATS puts that point on each shape's left
 * shoulder, tilted along it, which leaves the right one to the LIVE tag. */
export const PIN_CROWN =
  'M-6 0-7.4-6.8-3.3-3.7 0-9 3.3-3.7 7.4-6.8 6 0z' +
  'M-8.7-6.8a1.3 1.3 0 1 1 2.6 0a1.3 1.3 0 1 1-2.6 0zM-1.3-9a1.3 1.3 0 1 1 2.6 0a1.3 1.3 0 1 1-2.6 0z' +
  'M6.1-6.8a1.3 1.3 0 1 1 2.6 0a1.3 1.3 0 1 1-2.6 0z';
export const PIN_CROWN_COLOR = '#fbbf24';
export const PIN_CROWN_EDGE = '#78350f';

/** Where the crown sits on each PIN_SHAPES outline, as an SVG transform in
 * the pin's 24x32 viewBox. */
export const PIN_CROWN_SEATS: Record<EventType, string> = {
  EVENT: 'translate(7.2 1.7) rotate(-22)',
  SCHOOL: 'translate(7 2.4) rotate(-20)',
  CLUB: 'translate(7 3.8) rotate(-28)',
  BAR: 'translate(7.2 1) rotate(-12)',
  RESTAURANT: 'translate(7.2 1) rotate(-12)',
  CONGRESS: 'translate(6.1 1.8) rotate(-30)',
  CONCERT: 'translate(6.4 1.6) rotate(-28)',
};

/** The organizers whose events wear the crown, by Instagram handle in lower
 * case. By organizer, not by event: a weekly night is a new event with a new
 * id every time, its organizer the one thing that stays. By handle, because
 * that's all the map's payload says about them (EventCardDto carries no
 * organizerId). */
export const CROWNED_ORGANIZER_INSTAGRAMS: ReadonlySet<string> = new Set<string>([
  'bailemosbyfreddyib', // BailemosByFreddy — "Bailemos el social mas divertido"
]);

/** Every EventType, in the order the legend (and any pin listing) shows them. */
export const PIN_TYPES: EventType[] = ['EVENT', 'SCHOOL', 'CLUB', 'BAR', 'RESTAURANT', 'CONGRESS', 'CONCERT'];

/** Italian label per EventType — the map's legend and the event page's
 * eyebrow ("Scuola · Milano") share it so the wording can't drift apart. */
export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  EVENT: 'Evento',
  SCHOOL: 'Scuola',
  CLUB: 'Discoteca',
  BAR: 'Bar',
  RESTAURANT: 'Ristorante',
  CONGRESS: 'Congresso',
  CONCERT: 'Concerto',
};

/** Venue pins (the map's "Locali e scuole" layer) are round badges instead of
 * pointed pins, so a permanent place never reads as an event. The types they
 * share with EventType reuse its colour and glyph — a school is violet with a
 * graduation cap whether it's the place or one of its events; OTHER (halls,
 * theatres, squares...) gets a neutral slate and a building glyph. Glyphs are
 * the same paths as PIN_GLYPHS, which fit the badge's 24x24 viewBox too. */
export const VENUE_PIN_COLORS: Record<VenueType, string> = {
  SCHOOL: PIN_COLORS.SCHOOL,
  CLUB: PIN_COLORS.CLUB,
  BAR: PIN_COLORS.BAR,
  RESTAURANT: PIN_COLORS.RESTAURANT,
  OTHER: '#64748b', // slate: white glyph stays >= 4.5:1
};

export const VENUE_PIN_GLYPHS: Record<VenueType, string> = {
  SCHOOL: PIN_GLYPHS.SCHOOL,
  CLUB: PIN_GLYPHS.CLUB,
  BAR: PIN_GLYPHS.BAR,
  RESTAURANT: PIN_GLYPHS.RESTAURANT,
  // House with a door.
  OTHER: 'M12 6.5 6 11.5V17h4v-3.5h4V17h4v-5.5z',
};

/** Every VenueType, in the order the legend shows them. */
export const VENUE_TYPES: VenueType[] = ['SCHOOL', 'CLUB', 'BAR', 'RESTAURANT', 'OTHER'];

/** Italian label per VenueType, for the legend, the venue card and the venue's page. */
export const VENUE_TYPE_LABELS: Record<VenueType, string> = {
  SCHOOL: 'Scuola',
  CLUB: 'Discoteca',
  BAR: 'Bar',
  RESTAURANT: 'Ristorante',
  OTHER: 'Altro',
};

/** /scuole?tipo=tutti: the places list with every type, not just the schools
 * (SchoolList) — the list of the map's "Locali e scuole", and where the
 * menu's "Scuole e locali" leads. */
export const ALL_PLACES_QUERY = { tipo: 'tutti' } as const;
