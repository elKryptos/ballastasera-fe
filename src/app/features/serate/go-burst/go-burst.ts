import { Component, input } from '@angular/core';
import { SpecialEventType } from '../../../core/config/event-types';
import { HEART_PATH } from '../../../core/config/icons';
import {
  CONCERT_NOTE,
  CONCERT_NOTE_COLORS,
  CONGRESS_CONFETTI,
  PARTY_GOLD,
  PIN_COLORS,
  SPECIAL_GRADIENTS,
} from '../../../core/config/map-pins';

/** Whose reward: Ci vado's (any night's, or a special one's own), Mi piace's or «Cerco partner»'s. */
export type GoBurstKind = 'REGULAR' | SpecialEventType | 'LIKE' | 'PARTNER';

/** Where a reward comes out of: its centre in the card. */
export interface BurstAt {
  x: string;
  y: string;
}

/** A reward running; `at` null, from the ✓ on a list's flyer (go-burst.css). */
export interface RunningBurst {
  kind: GoBurstKind;
  at: BurstAt | null;
}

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
const SPARK_COLORS = [PARTY_GOLD, PIN_COLORS.EVENT, PIN_COLORS.BAR, '#7ff2dc', '#c4b5fd'];
const SPARKS: Piece[] = Array.from({ length: 16 }, (_, i) => ({
  cls: `fx-spark ${i % 2 ? 'fx-star ' : ''}fx-fly-${'abc'[i % 3]}`,
  at: `${FROM_CHECK}; transform: rotate(${Math.round(i * 22.5 - 90 + (i % 2) * 8)}deg)`,
  style: `background: ${SPARK_COLORS[i % SPARK_COLORS.length]}; animation-delay: ${(i % 4) * 0.03}s`,
}));

/** A congress's Fuochi: three fireworks over the row one after another (across it, wide as it is),
 * ten sparks each, in its colours, gold and white, then its confetti raining down it. */
const [MAGENTA, ORANGE] = SPECIAL_GRADIENTS.CONGRESS;
const FIREWORKS = [
  { left: '28%', top: '22px', delay: 0, colors: [MAGENTA, PARTY_GOLD] },
  { left: '62%', top: '50px', delay: 0.22, colors: [ORANGE, '#ffffff'] },
  { left: '88%', top: '16px', delay: 0.44, colors: [PARTY_GOLD, MAGENTA] },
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

/** «Cerco partner»: a ring of stars round the couples rising (COUPLES), in its greens and gold. */
const PARTNER_COLORS = ['var(--go-from)', PARTY_GOLD, '#7ff2dc'];
const PARTNER_SPARKS: Piece[] = Array.from({ length: 10 }, (_, i) => ({
  cls: `fx-spark fx-star fx-fly-${'bc'[i % 2]}`,
  at: `${FROM_CHECK}; transform: rotate(${i * 36 - 90}deg)`,
  style: `background: ${PARTNER_COLORS[i % PARTNER_COLORS.length]}; animation-delay: ${(i % 2) * 0.06}s`,
}));

/** What flies out of the row, by kind: the sblocco's sparks, a congress's fireworks and rain, «Cerco
 * partner»'s stars. What rises as little drawings (a concert's notes, hearts, couples) is apart (GLYPHS):
 * each is an svg. */
const PIECES: Partial<Record<GoBurstKind, Piece[]>> = {
  REGULAR: SPARKS,
  PARTNER: PARTNER_SPARKS,
  CONGRESS: [...FIREWORK_FLASHES, ...FIREWORK_SPARKS, ...RAIN],
};

/** Little drawings rising from where the reward comes out, a way for each angle: swaying as they go, each kept
 * upright (its svg turned back) as its way turns; their distances, sizes and colours in turn. */
function rising(angles: number[], look: { fly: number[]; step: number; scale: number[]; colors: readonly string[] }) {
  return angles.map((angle, i) => ({
    at: `${FROM_CHECK}; transform: rotate(${angle}deg)`,
    style: `--fly: ${look.fly[i % look.fly.length]}px; animation-delay: ${((i % 4) * look.step).toFixed(2)}s`,
    svg:
      `transform: rotate(${-angle}deg) scale(${look.scale[i % look.scale.length]}); ` +
      `color: ${look.colors[i % look.colors.length]}`,
  }));
}

/** A concert's Sul palco: twelve notes, in white and its stage lights and glowing in them. */
const NOTES = rising([-156, -142, -128, -116, -104, -92, -80, -68, -56, -44, -32, -20], {
  fly: [100, 128, 112],
  step: 0.07,
  scale: [1],
  colors: CONCERT_NOTE_COLORS,
});

/** Mi piace: nine hearts, some bigger than others. */
const HEARTS = rising([-162, -144, -126, -108, -90, -72, -54, -36, -18], {
  fly: [84, 118, 100],
  step: 0.06,
  scale: [1.25, 0.85, 1.05],
  colors: ['var(--go-to)', 'var(--go-from)', '#ffffff', PARTY_GOLD],
});

/** «Cerco partner»: seven couples. */
const COUPLES = rising([-156, -134, -112, -90, -68, -46, -24], {
  fly: [88, 120, 104],
  step: 0.06,
  scale: [1.35, 1.1],
  colors: ['var(--go-from)', '#ffffff', PARTY_GOLD],
});

/** What rises as little drawings: the box and the path they share, and each one's way. */
const GLYPHS: Partial<Record<GoBurstKind, { box: string; path: string; ways: typeof NOTES }>> = {
  CONCERT: { box: '0 0 10 11', path: CONCERT_NOTE, ways: NOTES },
  LIKE: { box: '4 5 16 16', path: HEART_PATH, ways: HEARTS },
  PARTNER: {
    box: '2 4 20 17',
    path:
      'M9 4.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7zM2.5 20.5c0-4 2.7-7 6.5-7s6.5 3 6.5 7z' +
      'M17 6.5a2.6 2.6 0 1 1 0 5.2a2.6 2.6 0 0 1 0-5.2zM17 20.5c0-2.8-.9-5-2.2-6.5c3.9-1.2 7 1.9 7 6.5z',
    ways: COUPLES,
  },
};

/** A concert's equaliser: bars along the foot of the row, behind its content, jumping to the beat, each
 * to its own height (--peak) and a beat of its own. */
const EQ_PEAKS = [0.9, 0.55, 1, 0.7, 0.45, 0.85, 0.6, 0.95, 0.5];
const EQ_BARS = Array.from({ length: 18 }, (_, i) => ({
  style:
    `left: ${(1 + i * 5.5).toFixed(1)}%; --peak: ${EQ_PEAKS[i % EQ_PEAKS.length]}; ` +
    `animation-delay: ${(((i * 5) % 7) * 0.025).toFixed(3)}s`,
}));

/**
 * The reward for saying Ci vado on a Serate row (canvas «Menu rivisto», the Prova and its note «Ci
 * vado · la ricompensa»), 1.3 s, CSS only. Any night gets the sblocco: a warm flash, gold rays and
 * waves from where it was pressed, sparks, a shine across. A congress its Fuochi: fireworks
 * over the row and confetti raining down it. A concert its Sul palco: a strobe on the row's double
 * beat, two stage lights sweeping it, an equaliser along its foot, sound waves and notes from the ✓.
 * Mi piace and «Cerco partner» (Serate v2) have a smaller one, whatever the night: a flash and waves in
 * their own colour, and hearts or little couples rising from it. Ci vado's stays the biggest.
 * A special night's in its lights, which its row passes down (--go-from, --go-to). In three parts,
 * wherever SwipeRow puts them: `back`, behind the row's content and clipped to its card; `front`, over it
 * (the sblocco's shine); `out`, what flies out of the row, from its host, past the card's clip. With "Riduci
 * movimento" there's none of it.
 */
@Component({
  selector: 'app-go-burst',
  templateUrl: './go-burst.html',
  styleUrl: './go-burst.css',
  host: {
    'aria-hidden': 'true',
    '[attr.data-kind]': 'kind()',
    '[attr.data-part]': 'part()',
    '[style.--burst-x]': 'at()?.x',
    '[style.--burst-y]': 'at()?.y',
  },
})
export class GoBurst {
  readonly kind = input.required<GoBurstKind>();
  readonly part = input.required<'back' | 'front' | 'out'>();
  /** Where it comes out of; null, the ✓ on a list's flyer. */
  readonly at = input<BurstAt | null>(null);

  protected readonly pieces = PIECES;
  protected readonly glyphs = GLYPHS;
  protected readonly eqBars = EQ_BARS;
}
