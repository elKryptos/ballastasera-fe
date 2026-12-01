import { Component, input } from '@angular/core';
import { SpecialEventType } from '../../../core/config/event-types';
import { CONCERT_LIGHTS, CONCERT_NOTE, CONGRESS_CONFETTI, PIN_COLORS, SPECIAL_GRADIENTS } from '../../../core/config/map-pins';

/** Whose reward: any night's, or a special one's own. */
export type GoBurstKind = 'REGULAR' | SpecialEventType;

/** One piece of the reward: its class and its whole inline style, worked out once here. Its wrapper
 * (.fx-p) sits on its origin, turned to its way; the piece flies straight along it. */
interface Piece {
  cls: string;
  at: string;
  style: string;
}

/** The ✓ on the flyer, seen from the row (go-burst.css sets --cx and --cy, the card's). */
const FROM_CHECK = 'left: calc(var(--cx) + 1px); top: calc(var(--cy) + 1px)';

/** The sblocco: 16 pieces all round the ✓, stars and squares in turn, in the night's gold and rose and
 * the map's colours, flying three distances (fx-fly-a, b, c). */
const SPARK_COLORS = ['#ffd166', PIN_COLORS.EVENT, PIN_COLORS.BAR, '#7ff2dc', CONCERT_LIGHTS[1]];
const SPARKS: Piece[] = Array.from({ length: 16 }, (_, i) => ({
  cls: `fx-spark ${i % 2 ? 'fx-star ' : ''}fx-fly-${'abc'[i % 3]}`,
  at: `${FROM_CHECK}; transform: rotate(${Math.round(i * 22.5 - 90 + (i % 2) * 8)}deg)`,
  style: `background: ${SPARK_COLORS[i % SPARK_COLORS.length]}; animation-delay: ${(i % 4) * 0.03}s`,
}));

/** A congress's Fuochi: three fireworks over the row one after another (across it, wide as it is),
 * ten sparks each, in its colours, gold and white, then its confetti raining down it. */
const [MAGENTA, ORANGE] = SPECIAL_GRADIENTS.CONGRESS;
const FIREWORKS = [
  { left: '28%', top: '22px', delay: 0, colors: [MAGENTA, '#ffd166'] },
  { left: '62%', top: '50px', delay: 0.22, colors: [ORANGE, '#ffffff'] },
  { left: '88%', top: '16px', delay: 0.44, colors: ['#ffd166', MAGENTA] },
];
const FIREWORK_FLASHES: Piece[] = FIREWORKS.map((firework) => ({
  cls: 'fx-firework-flash',
  at: `left: ${firework.left}; top: ${firework.top}`,
  style: `animation-delay: ${firework.delay}s`,
}));
const FIREWORK_SPARKS: Piece[] = FIREWORKS.flatMap((firework, j) =>
  Array.from({ length: 10 }, (_, i) => ({
    cls: 'fx-spark fx-firework',
    at: `left: ${firework.left}; top: ${firework.top}; transform: rotate(${i * 36 + j * 12}deg)`,
    style: `background: ${firework.colors[i % 2]}; animation-delay: ${firework.delay}s`,
  })),
);
const RAIN: Piece[] = Array.from({ length: 18 }, (_, i) => ({
  cls: 'fx-spark fx-rain',
  at: `left: ${3 + i * 5.4}%; top: -6px`,
  style:
    `--drift: ${i % 2 ? -24 : 24}px; background: ${CONGRESS_CONFETTI[i % CONGRESS_CONFETTI.length]}; ` +
    `animation-delay: ${((i % 5) * 0.07 + 0.3).toFixed(2)}s`,
}));

/** A concert's Sul palco: eight notes flying up from the ✓, in white and its stage lights, each kept
 * upright (its svg turned back) as its way turns. */
const NOTE_COLORS = ['#ffffff', ...CONCERT_LIGHTS];
const NOTES = [-150, -128, -110, -95, -80, -65, -48, -30].map((angle, i) => ({
  at: `${FROM_CHECK}; transform: rotate(${angle}deg)`,
  style: `animation-delay: ${(i % 4) * 0.08}s`,
  upright: `rotate(${-angle}deg)`,
  color: NOTE_COLORS[i % NOTE_COLORS.length],
}));

/**
 * The reward for saying Ci vado on a Serate row (canvas «Menu rivisto», the Prova and its note «Ci
 * vado · la ricompensa»), 1.3 s, CSS only. Any night gets the sblocco: a warm flash, gold rays and
 * waves from the ✓, sparks, a shine across, «CI VAI!» and a «+1». A congress its Fuochi: fireworks
 * over the row and confetti raining down it. A concert its Sul palco: two stage lights crossing it,
 * sound waves and notes from the ✓. A special night's in its pin's colours, which its row passes down
 * (--special-from, --special-to). In three parts, wherever SwipeRow puts them: `back`, behind the
 * row's content and clipped to its card; `front`, over it (the sblocco's shine); `out`, what flies out
 * of the row, from its host, past the card's clip. With "Riduci movimento" there's none of it.
 */
@Component({
  selector: 'app-go-burst',
  templateUrl: './go-burst.html',
  styleUrl: './go-burst.css',
  host: { 'aria-hidden': 'true', '[attr.data-kind]': 'kind()', '[attr.data-part]': 'part()' },
})
export class GoBurst {
  readonly kind = input.required<GoBurstKind>();
  readonly part = input.required<'back' | 'front' | 'out'>();

  protected readonly sparks = SPARKS;
  protected readonly fireworks = [...FIREWORK_FLASHES, ...FIREWORK_SPARKS, ...RAIN];
  protected readonly notes = NOTES;
  protected readonly note = CONCERT_NOTE;
}
