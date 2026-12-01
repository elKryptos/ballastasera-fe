import { Component, input } from '@angular/core';
import { SpecialEventType } from '../../../core/config/event-types';

/** Whose reward: any night's, or a special one's own. */
export type GoBurstKind = 'REGULAR' | SpecialEventType;

/** One spark's way: its wrapper on its origin, turned to its angle; the spark flies straight along it. */
interface Spark {
  left: string;
  top: string;
  turn: string;
  cls: string;
  color: string;
  delay: string;
}

/** The sblocco: 16 sparks all round the ✓ (56×74 from the row), stars and confetti in turn, flying
 * three distances (fx-fly-a, b, c). */
const SPARK_COLORS = ['#ffd166', '#ff4d6d', '#ffa24c', '#7ff2dc', '#c4b5fd'];
const SPARKS: Spark[] = Array.from({ length: 16 }, (_, i) => ({
  left: '56px',
  top: '74px',
  turn: `rotate(${Math.round(i * 22.5 - 90 + (i % 2) * 8)}deg)`,
  cls: `fx-spark ${i % 2 ? 'fx-star ' : ''}fx-fly-${'abc'[i % 3]}`,
  color: SPARK_COLORS[i % SPARK_COLORS.length],
  delay: `${(i % 4) * 0.03}s`,
}));

/** A congress's Fuochi: three fireworks over the row one after another (across it, wide as it is),
 * ten sparks each, then confetti raining down it. */
const FIREWORKS = [
  { left: '28%', top: '22px', delay: 0, colors: ['#ff3d9a', '#ffd166'] },
  { left: '62%', top: '50px', delay: 0.22, colors: ['#ff9f1c', '#ffffff'] },
  { left: '88%', top: '16px', delay: 0.44, colors: ['#ffd166', '#ff3d9a'] },
];
const FIREWORK_SPARKS: Spark[] = FIREWORKS.flatMap((firework, j) =>
  Array.from({ length: 10 }, (_, i) => ({
    left: firework.left,
    top: firework.top,
    turn: `rotate(${i * 36 + j * 12}deg)`,
    cls: 'fx-spark fx-firework',
    color: firework.colors[i % 2],
    delay: `${firework.delay}s`,
  })),
);
const RAIN_COLORS = ['#ff3d9a', '#ff9f1c', '#ffd166', '#ffffff', '#2dd4bf', '#8b5cf6'];
const RAIN: Spark[] = Array.from({ length: 18 }, (_, i) => ({
  left: `${3 + i * 5.4}%`,
  top: '-6px',
  turn: 'none',
  cls: `fx-spark ${i % 2 ? 'fx-rain-l' : 'fx-rain-r'}`,
  color: RAIN_COLORS[i % RAIN_COLORS.length],
  delay: `${((i % 5) * 0.07 + 0.3).toFixed(2)}s`,
}));

/** A concert's Sul palco: eight notes flying up from the ✓, each kept upright (upright) as its way
 * turns. */
const NOTE_COLORS = ['#ffffff', '#67e8f9', '#c4b5fd'];
const NOTES = [-150, -128, -110, -95, -80, -65, -48, -30].map((angle, i) => ({
  turn: `rotate(${angle}deg)`,
  upright: `rotate(${-angle}deg)`,
  color: NOTE_COLORS[i % NOTE_COLORS.length],
  delay: `${(i % 4) * 0.08}s`,
}));
/** An eighth note, 10 x 11. */
const NOTE = 'M6.2 0h1.2v8.6H6.2zM1.8 8.6a2.8 2.1 0 1 1 5.6 0a2.8 2.1 0 1 1-5.6 0zM7.4 0c1.2 1.6 2.6 2.4 2.2 4.6c-.4-1.2-1.2-1.8-2.2-2z';

/**
 * The reward for saying Ci vado on a Serate row (canvas «Menu rivisto», the Prova and its note «Ci
 * vado · la ricompensa»), 1.3 s, CSS only. Any night gets the sblocco: a warm flash, gold rays and
 * waves from the ✓, sparks, a shine across, «CI VAI!» and a «+1». A congress its Fuochi: fireworks
 * over the row and confetti raining down it. A concert its Sul palco: two stage lights crossing it,
 * sound waves and notes from the ✓. In three parts, wherever SwipeRow puts them: `back`, behind the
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
  protected readonly fireworks = FIREWORKS;
  protected readonly fireworkSparks = FIREWORK_SPARKS;
  protected readonly rain = RAIN;
  protected readonly notes = NOTES;
  protected readonly note = NOTE;
}
