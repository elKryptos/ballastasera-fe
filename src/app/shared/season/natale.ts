import { isPlatformBrowser } from '@angular/common';
import { Component, ElementRef, PLATFORM_ID, computed, effect, inject, input } from '@angular/core';
import { SeasonService } from '../../core/services/season.service';
import { reducedMotion } from '../../core/utils/reduced-motion';

/* Natale's pieces, added only while SeasonService says it's Natale: the snow (the page, the top bar
and the rail, one component), the lights (on phones over Serate, Lista and the home, on desktop under the rail's logo)
and the logo's LED (injectNataleLed).
Styles: season-natale.css, global like Halloween's. Decoration only: hidden from screen readers and
from the pointer, and still for anyone who asks for less motion or stops it from the menu. */

/** Seeded, so every visit draws the same snow and the same lights. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

/** Three depths: far (small, slow), middle, and near (big, blurred, fast). */
const FLAKES = (() => {
  const random = seeded(11);
  return Array.from({ length: 70 }, () => {
    const depth = random();
    const near = depth > 0.9;
    const middle = !near && depth > 0.5;
    const fall = near ? 7 + random() * 3 : middle ? 10 + random() * 4 : 15 + random() * 6;
    return {
      // The near ones, big and blurred (.season-flake-near): the page's depth, too much for the top bar.
      near,
      left: random() * 100,
      size: near ? 7 + random() * 4 : middle ? 3.5 + random() * 2 : 2 + random() * 1.5,
      opacity: near ? 0.45 : middle ? 0.9 : 0.6,
      fall: `${fall.toFixed(1)}s`,
      // Already on its way when the page opens, each at its own point of the fall.
      delay: `${(-random() * fall).toFixed(1)}s`,
      sway: `${(2.4 + random() * 2.6).toFixed(1)}s`,
    };
  });
})();

/** Falling snow, behind whatever is in the box it's put in (z-index -1): the page's cards and flyers
 * cover it, so it only shows around them. Where: its class (season-natale.css) — season-snow-page
 * over the whole screen, behind its page (Serate, Lista, the home), season-snow-bar in the phones'
 * top bar (small flakes only), none for the rail. */
@Component({
  selector: 'app-natale-snow',
  template: `
    @for (flake of flakes(); track $index) {
      <i
        class="season-flake"
        [class.season-flake-near]="flake.near"
        [style.left.%]="flake.left"
        [style.width.px]="flake.size"
        [style.height.px]="flake.size"
        [style.opacity]="flake.opacity"
        [style.--fall]="flake.fall"
        [style.--delay]="flake.delay"
        [style.--sway]="flake.sway"
      ></i>
    }
  `,
  host: { class: 'season-snow', 'aria-hidden': 'true' },
})
export class NataleSnow {
  /** How many flakes, up to 70. */
  readonly count = input(40);

  protected readonly flakes = computed(() => FLAKES.slice(0, this.count()));
}

/** The wire: three swags across the box, from 2 at the hooks to 16 at the bottom of each (of 32). */
const SWAGS = 3;
const BULB_COLORS = [
  'var(--natale-gold)',
  'var(--natale-rose)',
  'var(--natale-mint)',
  'var(--natale-ice)',
];
const BULBS = Array.from({ length: SWAGS }, (_, swag) =>
  [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => ({ swag, t })),
)
  .flat()
  .map(({ swag, t }, i) => ({
    left: ((swag + t) / SWAGS) * 100,
    // Hanging just under the wire: the same curve as the path below, 1 lower.
    top: ((3 + 56 * t * (1 - t)) / 32) * 100,
    rotate: `${((i % 3) - 1) * 9}deg`,
    color: BULB_COLORS[i % BULB_COLORS.length],
    // Each at its own pace, so no two neighbours go dim together.
    twinkle: `${(1.8 + (i % 5) * 0.45).toFixed(2)}s`,
    delay: `${(-(i * 0.37) % 2).toFixed(2)}s`,
  }));

/** A string of lights across its box's width, 2rem tall: in the flow, so it takes its own room and
 * never sits over anything. The host sets its width and margins. */
@Component({
  selector: 'app-natale-lights',
  template: `
    <svg viewBox="0 0 300 32" preserveAspectRatio="none" class="absolute inset-0 size-full">
      <path
        d="M0 2Q50 30 100 2Q150 30 200 2Q250 30 300 2"
        fill="none"
        stroke="var(--natale-wire)"
        stroke-width="1.6"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    @for (bulb of bulbs; track $index) {
      <i
        class="season-bulb"
        [style.left.%]="bulb.left"
        [style.top.%]="bulb.top"
        [style.rotate]="bulb.rotate"
        [style.--bulb]="bulb.color"
        [style.--twinkle]="bulb.twinkle"
        [style.--delay]="bulb.delay"
      ></i>
    }
  `,
  host: { class: 'season-lights block', 'aria-hidden': 'true' },
})
export class NataleLights {
  protected readonly bulbs = BULBS;
}

/** How long the logo's LED holds each colour, and how many it goes through (season-natale.css,
 * .brand-mark[data-led]). */
const LED_MS = 1500;
const LED_COLORS = 4;

/** The logo's drop as a Christmas LED: every LED_MS the marks in the host (.brand-mark) take the next
 * colour, by data-led, which season-natale.css paints. A timer on the DOM, not a CSS animation of
 * `color`: that restyled and repainted the mark on every frame, most of a slow phone's main thread;
 * this is one change per colour. Not through a signal either, which would run change detection each
 * time. Only while it's Natale, the snow isn't stopped from the menu and the visitor hasn't asked for
 * less motion: otherwise no timer, and the drop stays rose. Call from an injection context. */
export function injectNataleLed(): void {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
  const season = inject(SeasonService);
  const host: HTMLElement = inject(ElementRef).nativeElement;
  const lessMotion = reducedMotion();
  const marks = () => host.querySelectorAll('.brand-mark');
  effect((onCleanup) => {
    if (lessMotion || !season.natale() || !season.snowing()) return;
    let step = 0;
    const timer = setInterval(() => {
      step = (step + 1) % LED_COLORS;
      for (const mark of marks()) mark.setAttribute('data-led', String(step));
    }, LED_MS);
    onCleanup(() => {
      clearInterval(timer);
      for (const mark of marks()) mark.removeAttribute('data-led');
    });
  });
}
