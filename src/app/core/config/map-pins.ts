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

/** The pins' heads (the Tubo look, canvas «Pines v2»): a shape per kind, colour alone not being enough
 * (colourblindness, greyscale) — a circle for an evening of dancing, a hexagon for a school, a rhombus for
 * a club, a soft square for a bar and a restaurant (a place to sit, told apart by its glyph), a star for a
 * congress and a record for a concert (the circle, with its own gradient and marks). Each centred on
 * (12, 10.5) of the 24x32 viewBox, clockwise. The inner tube is the head drawn again at 0.8. */
const HEAD_CIRCLE = 'M12 0a10.5 10.5 0 1 1 0 21a10.5 10.5 0 1 1 0-21z';
const HEAD_SQUIRCLE = 'M8 .5h8a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6z';
export const PIN_HEADS: Record<EventType, string> = {
  EVENT: HEAD_CIRCLE,
  SCHOOL: 'M13.73 .5L19.8 4Q21.53 5 21.53 7V14Q21.53 16 19.8 17L13.73 20.5Q12 21.5 10.27 20.5L4.2 17Q2.47 16 2.47 14V7Q2.47 5 4.2 4L10.27 .5Q12 -.5 13.73 .5z',
  CLUB: 'M13.77 .77L21.73 8.73Q23.5 10.5 21.73 12.27L13.77 20.23Q12 22 10.23 20.23L2.27 12.27Q.5 10.5 2.27 8.73L10.23 .77Q12 -1 13.77 .77z',
  BAR: HEAD_SQUIRCLE,
  RESTAURANT: HEAD_SQUIRCLE,
  CONGRESS: 'M12 -1.3L14.66 2.32L18.94 0.95L18.96 5.45L23.22 6.85L20.6 10.5L23.22 14.15L18.96 15.55L18.94 20.05L14.66 18.68L12 22.3L9.34 18.68L5.06 20.05L5.04 15.55L0.78 14.15L3.4 10.5L0.78 6.85L5.04 5.45L5.06 0.95L9.34 2.32z',
  CONCERT: HEAD_CIRCLE,
};

/** Each head with its short pointer, as ONE outline (merged, the join and the tip rounded like a bent
 * tube, generated from PIN_HEADS): a see-through body or a stroked tube never shows a seam where the
 * two met. Tip at (12, 26.1); the pin's anchor stays (12, 32), where its lit dot sits on the ground. */
const OUTLINE_CIRCLE = 'M11.9 0L12.79 0.03L13.89 0.17L14.95 0.42L15.9 0.75L16.9 1.21L17.77 1.73L18.21 2.04L18.71 2.43L19.38 3.03L20.07 3.78L20.44 4.25L20.78 4.74L21.3 5.63L21.75 6.59L22.07 7.54L22.33 8.61L22.47 9.69L22.5 10.6L22.47 11.28L22.36 12.19L22.23 12.87L22.02 13.63L21.79 14.29L21.44 15.1L21.05 15.83L20.62 16.49L20.08 17.21L19.59 17.76L18.95 18.37L18.2 18.98L17.53 19.42L16.9 19.79L16.1 20.17L14.94 20.62L14.62 20.88L14.42 21.14L14.3 21.39L12.65 25.7L12.53 25.9L12.35 26.05L12.13 26.13L11.89 26.13L11.67 26.06L11.48 25.91L11.35 25.69L9.68 21.34L9.48 20.99L9.26 20.76L8.99 20.58L7.9 20.17L7.18 19.83L6.47 19.42L5.75 18.94L5.05 18.37L4.41 17.76L3.74 16.98L3.22 16.26L2.8 15.56L2.44 14.85L2.14 14.12L1.92 13.46L1.73 12.66L1.59 11.88L1.52 11.2L1.5 10.4L1.57 9.29L1.73 8.34L1.95 7.45L2.32 6.43L2.7 5.63L3.22 4.74L3.51 4.32L3.92 3.79L4.53 3.12L5.28 2.43L6.07 1.83L6.91 1.31L7.93 0.82L8.95 0.45L9.86 0.22L10.9 0.06z';
const OUTLINE_SQUIRCLE = 'M8 0.5L16.2 0.5L16.7 0.54L17.19 0.62L17.6 0.71L18.06 0.86L18.79 1.19L19.47 1.6L20.1 2.12L20.62 2.68L21.1 3.34L21.48 4.05L21.75 4.79L21.93 5.56L21.98 5.98L22 6.45L21.99 14.78L21.95 15.24L21.83 15.93L21.65 16.52L21.42 17.07L21.19 17.52L20.98 17.85L20.68 18.25L20.35 18.64L19.98 18.99L19.58 19.31L18.92 19.74L18.3 20.04L17.53 20.3L17.05 20.41L16.58 20.47L15.63 20.5L15.32 20.54L14.93 20.68L14.65 20.88L14.44 21.13L14.28 21.43L12.65 25.7L12.53 25.9L12.35 26.05L12.13 26.13L11.89 26.13L11.67 26.06L11.48 25.91L11.35 25.69L9.7 21.4L9.56 21.13L9.34 20.88L9.06 20.68L8.68 20.53L8.42 20.5L7.73 20.49L7.25 20.45L6.75 20.37L6.17 20.22L5.7 20.04L5.25 19.83L4.81 19.58L4.42 19.32L4.02 18.99L3.58 18.56L3.21 18.11L2.87 17.61L2.58 17.07L2.34 16.5L2.18 15.98L2.08 15.44L2 14.6L2 6.38L2.03 5.88L2.1 5.38L2.24 4.82L2.41 4.32L2.59 3.91L2.8 3.51L3.02 3.15L3.29 2.79L3.56 2.47L3.9 2.12L4.2 1.86L4.6 1.55L5.05 1.28L5.42 1.08L5.76 0.94L6.24 0.76L7.07 0.57L7.57 0.52z';
export const PIN_SHAPES: Record<EventType, string> = {
  EVENT: OUTLINE_CIRCLE,
  SCHOOL: 'M11.97 0L12.34 0.02L12.84 0.12L13.3 0.28L13.65 0.46L19.94 4.08L20.27 4.32L20.5 4.51L20.79 4.81L20.97 5.05L21.17 5.39L21.35 5.82L21.46 6.25L21.52 6.69L21.53 14.02L21.48 14.68L21.4 15.04L21.28 15.38L21.1 15.75L20.95 15.99L20.71 16.28L20.46 16.53L20.15 16.78L19.83 16.98L15.5 19.47L15.2 19.66L14.99 19.86L14.71 20.32L12.65 25.7L12.53 25.9L12.35 26.05L12.13 26.13L11.89 26.13L11.67 26.06L11.48 25.91L11.35 25.69L9.29 20.31L9.1 19.97L8.87 19.73L8.67 19.58L4.21 17L3.88 16.8L3.57 16.55L3.26 16.25L3.01 15.92L2.81 15.57L2.67 15.25L2.56 14.87L2.51 14.56L2.47 14.17L2.47 6.98L2.49 6.55L2.55 6.19L2.64 5.83L2.8 5.44L2.99 5.11L3.2 4.83L3.51 4.5L3.81 4.25L4.27 3.96L10.47 0.39L10.85 0.22L11.26 0.09L11.61 0.03z',
  CLUB: 'M11.97 -0.12L12.39 -0.07L12.83 0.08L13.32 0.38L13.71 0.71L21.9 8.9L22.26 9.38L22.46 9.76L22.57 10.11L22.61 10.53L22.57 10.9L22.45 11.25L22.25 11.64L21.93 12.06L15.57 18.43L15.38 18.67L15.25 18.91L12.65 25.7L12.53 25.9L12.35 26.05L12.13 26.13L11.89 26.13L11.67 26.06L11.48 25.91L11.35 25.69L8.82 19.11L8.61 18.65L8.42 18.42L2.07 12.06L1.77 11.66L1.56 11.29L1.43 10.91L1.39 10.51L1.44 10.05L1.59 9.64L1.89 9.16L2.28 8.72L10.41 0.6L10.83 0.27L11.17 0.08L11.55 -0.06z',
  BAR: OUTLINE_SQUIRCLE,
  RESTAURANT: OUTLINE_SQUIRCLE,
  CONGRESS: 'M12.06 -0.81L12.29 -0.76L12.56 -0.54L14.04 1.48L14.26 1.72L14.53 1.91L14.84 2.03L15.16 2.08L15.58 2.02L18.03 1.24L18.27 1.21L18.5 1.26L18.7 1.38L18.85 1.56L18.93 1.78L18.94 1.91L18.96 4.47L19.01 4.82L19.11 5.06L19.29 5.33L19.53 5.56L19.9 5.76L22.31 6.55L22.52 6.66L22.68 6.83L22.77 7.05L22.79 7.29L22.73 7.51L22.66 7.63L21.23 9.63L21.05 9.93L20.95 10.25L20.93 10.58L20.98 10.9L21.15 11.25L22.66 13.38L22.77 13.59L22.79 13.82L22.74 14.05L22.61 14.25L22.43 14.4L19.9 15.24L19.58 15.4L19.33 15.62L19.18 15.82L19.04 16.11L18.96 16.54L18.94 19.09L18.9 19.32L18.79 19.53L18.61 19.69L18.39 19.78L18.16 19.79L16.6 19.3L16.14 19.22L15.81 19.25L15.57 19.32L15.28 19.48L15.04 19.7L14.78 20.13L12.65 25.7L12.53 25.9L12.35 26.05L12.13 26.13L11.89 26.13L11.67 26.06L11.48 25.91L11.35 25.69L9.22 20.13L9.02 19.77L8.85 19.59L8.59 19.39L8.27 19.27L7.95 19.22L7.46 19.28L5.97 19.76L5.74 19.79L5.51 19.75L5.3 19.63L5.15 19.45L5.07 19.22L5.06 19.09L5.04 16.59L5.01 16.28L4.9 15.96L4.73 15.68L4.48 15.45L4.1 15.24L1.69 14.45L1.48 14.34L1.32 14.16L1.23 13.95L1.21 13.71L1.32 13.39L2.81 11.31L2.97 11.02L3.05 10.77L3.07 10.44L3.02 10.12L2.82 9.7L1.34 7.63L1.24 7.42L1.21 7.19L1.25 6.96L1.38 6.75L1.56 6.61L4.1 5.75L4.42 5.59L4.67 5.38L4.82 5.19L4.99 4.81L5.04 4.42L5.06 1.91L5.1 1.68L5.21 1.47L5.39 1.31L5.61 1.22L5.84 1.21L5.97 1.24L8.1 1.93L8.65 2.07L8.99 2.06L9.3 1.98L9.67 1.77L9.96 1.48L11.44 -0.54L11.61 -0.7L11.83 -0.8z',
  CONCERT: OUTLINE_CIRCLE,
};

/** Each type's glyph, drawn white and centred around (12, 12) of a 24-wide box: the venue badges and
 * Serate's SpecialSign draw them as they are; PIN_GLYPHS fits them into the pins' heads. One path each:
 * what the design draws in the pin's colour over the white — the disco ball's seams, the olive — is a
 * gap in the path. */
export const TYPE_GLYPHS: Record<EventType, string> = {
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

/** TYPE_GLYPHS fitted into PIN_HEADS (scaled about their middle onto (12, 10.5)), in the parts the map
 * moves on their own (MapPinIcons, the gestures in styles.css): the
 * couple's two dancers, the disco ball and its sparkle, fork and knife; one part for the rest. */
export const PIN_GLYPH_PARTS: Record<EventType, readonly string[]> = {
  EVENT: ['M8.48 7.46A1.36 1.36 0 1 1 11.2 7.46 1.36 1.36 0 1 1 8.48 7.46ZM9.84 9.3L12 14.82H7.68Z', 'M12.96 7.46A1.36 1.36 0 1 1 15.68 7.46 1.36 1.36 0 1 1 12.96 7.46ZM13.44 9.3H15.16L16.34 7.8A0.48 0.48 0 0 1 17.1 8.4L15.2 10.8V14.9H13.44V10.98L10.91 11.14A0.48 0.48 0 0 1 10.85 10.18L13.44 10.02Z'],
  SCHOOL: ['M12 6.51L6.68 8.79 12 11.07 17.32 8.79ZM8.58 10.46V12.97C8.58 13.81 10.1 14.49 12 14.49S15.42 13.81 15.42 12.97V10.46L12 12.21Z'],
  CLUB: ['M11.58 6.16H12.42V7.67H11.58ZM12.81 8.07A3.5 3.5 0 0 1 15.21 10.08L13.66 10.08A3.81 1.78 90 0 0 12.81 8.07ZM11.2 8.07A3.81 1.78 90 0 0 10.34 10.08L8.79 10.08A3.5 3.5 0 0 1 11.2 8.07ZM10.96 10.08A3.18 1.15 90 0 1 13.04 10.08ZM13.74 10.64L15.4 10.64A3.5 3.5 0 0 1 15.49 11.2L13.78 11.2A3.81 1.78 90 0 0 13.74 10.64ZM8.61 10.64L10.26 10.64A3.81 1.78 90 0 0 10.22 11.2L8.51 11.2A3.5 3.5 0 0 1 8.61 10.64ZM10.89 10.64L13.11 10.64A3.18 1.15 90 0 1 13.15 11.2L10.85 11.2A3.18 1.15 90 0 1 10.89 10.64ZM13.78 11.76L15.49 11.76A3.5 3.5 0 0 1 15.4 12.32L13.74 12.32A3.81 1.78 90 0 0 13.78 11.76ZM8.51 11.76L10.22 11.76A3.81 1.78 90 0 0 10.26 12.32L8.61 12.32A3.5 3.5 0 0 1 8.51 11.76ZM10.85 11.76L13.15 11.76A3.18 1.15 90 0 1 13.11 12.32L10.89 12.32A3.18 1.15 90 0 1 10.85 11.76ZM13.66 12.88L15.21 12.88A3.5 3.5 0 0 1 12.81 14.89 3.81 1.78 90 0 0 13.66 12.88ZM8.79 12.88L10.34 12.88A3.81 1.78 90 0 0 11.2 14.89 3.5 3.5 0 0 1 8.79 12.88ZM10.96 12.88L13.04 12.88A3.18 1.15 90 0 1 10.96 12.88Z', 'M16.34 6.58L16.69 7.42 17.53 7.77 16.69 8.12 16.34 8.96 15.99 8.12 15.15 7.77 15.99 7.42Z'],
  BAR: ['M8 6.5H16L12.8 10.74V13.7H14.4V14.5H9.6V13.7H11.2V10.74ZM13.2 7.78A0.8 0.8 0 1 0 14.8 7.78 0.8 0.8 0 1 0 13.2 7.78Z'],
  RESTAURANT: ['M8.48 6.02V9.22A1.28 1.28 0 0 0 9.44 10.5V14.98H10.56V10.5A1.28 1.28 0 0 0 11.52 9.22V6.02H10.8V8.74H10.32V6.02H9.6V8.74H9.12V6.02Z', 'M14.72 6.02C16.24 6.82 16.4 9.54 15.6 11.14V14.98H14.48Z'],
  CONGRESS: ['M12 6.83L13.02 9.46 15.84 9.61 13.64 11.39 14.37 14.12 12 12.59 9.63 14.12 10.36 11.39 8.16 9.61 10.98 9.46Z'],
  CONCERT: ['M10.56 8.04L15.36 6.96V8.28L10.56 9.36ZM10.56 8.04H11.34V12.96H10.56ZM14.58 7.14H15.36V12.12H14.58ZM8.22 12.96A1.56 1.14 0 1 1 11.34 12.96 1.56 1.14 0 1 1 8.22 12.96ZM12.24 12.12A1.56 1.14 0 1 1 15.36 12.12 1.56 1.14 0 1 1 12.24 12.12Z'],
};

/** TYPE_GLYPHS fitted into PIN_HEADS, whole: the still pins (EventPinIcon). */
export const PIN_GLYPHS = Object.fromEntries(
  Object.entries(PIN_GLYPH_PARTS).map(([type, parts]) => [type, parts.join('')]),
) as Record<EventType, string>;

/** Where each part of PIN_GLYPH_PARTS turns, as a transform-origin over the whole pin: the dancers at
 * their feet, the ball at its string, the glass, fork and knife at their foot, the cap and the star at
 * their middle, the notes at their heads. */
export const PIN_GLYPH_PIVOTS: Record<EventType, readonly string[]> = {
  EVENT: ['41% 46.3%', '57.5% 46.6%'],
  SCHOOL: ['50% 35.3%'],
  CLUB: ['50% 19.3%', '68.1% 24.3%'],
  BAR: ['50% 45.3%'],
  RESTAURANT: ['41.7% 46.8%', '63.7% 46.8%'],
  CONGRESS: ['50% 32.7%'],
  CONCERT: ['49.1% 44.1%'],
};

/** The pins' night: the smoked body behind the tube, a selected pin's glyph. */
export const PIN_NIGHT = '#17112a';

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
  EVENT: 'translate(4.8 3.3) rotate(-42)',
  SCHOOL: 'translate(6.6 2.3) rotate(-30)',
  CLUB: 'translate(6.2 4.6) rotate(-45)',
  BAR: 'translate(4.6 2.9) rotate(-40)',
  RESTAURANT: 'translate(4.6 2.9) rotate(-40)',
  CONGRESS: 'translate(5 3.4) rotate(-36)',
  CONCERT: 'translate(4.8 3.3) rotate(-42)',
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
 * the same paths as TYPE_GLYPHS, which fit the badge's 24x24 viewBox. */
export const VENUE_PIN_COLORS: Record<VenueType, string> = {
  SCHOOL: PIN_COLORS.SCHOOL,
  CLUB: PIN_COLORS.CLUB,
  BAR: PIN_COLORS.BAR,
  RESTAURANT: PIN_COLORS.RESTAURANT,
  OTHER: '#64748b', // slate: white glyph stays >= 4.5:1
};

export const VENUE_PIN_GLYPHS: Record<VenueType, string> = {
  SCHOOL: TYPE_GLYPHS.SCHOOL,
  CLUB: TYPE_GLYPHS.CLUB,
  BAR: TYPE_GLYPHS.BAR,
  RESTAURANT: TYPE_GLYPHS.RESTAURANT,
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
