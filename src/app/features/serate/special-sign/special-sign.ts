import { Component, booleanAttribute, input } from '@angular/core';
import { SpecialEventType } from '../../../core/config/event-types';
import { CONGRESS_BURST, CONGRESS_CONFETTI, TYPE_GLYPHS } from '../../../core/config/map-pins';
import { svgId } from '../../../core/utils/svg-id';

/** The congress's confetti, fanned upward each its own way (--dx, --dy) and spun (--r), as on its
 * map pin, closer in. */
const CONFETTI = [
  [-13, -12],
  [-5, -17],
  [4, -18],
  [12, -13],
  [16, -4],
  [-16, -3],
].map(([dx, dy], i) => ({
  style: `--dx: ${dx}px; --dy: ${dy}px; --r: ${(i % 2 ? 1 : -1) * 180}deg; background: ${CONGRESS_CONFETTI[i]}`,
}));

/**
 * What moves by a special night's pill in a Serate row (canvas «Menu rivisto», the Prova): a concert
 * its music, an equalizer of four bars; a congress its pin, small — the burst with its star, rays
 * turning behind it and a hop with confetti every few seconds, on the map pin's own keyframes
 * (styles.css). In its pin's colours, which its row passes down (--special-from, --special-to).
 * Livelier while its row's Ci vado reward runs (hype). Decorative; with "Riduci movimento" it sits
 * still.
 */
@Component({
  selector: 'app-special-sign',
  host: { 'aria-hidden': 'true', '[class.hype]': 'hype()' },
  template: `
    @switch (kind()) {
      @case ('CONCERT') {
        <span class="eq"><i></i><i></i><i></i><i></i></span>
      }
      @case ('CONGRESS') {
        <span class="burst">
          <span class="rays"></span>
          <svg viewBox="0 -0.5 24 24">
            <defs>
              <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style="stop-color: var(--special-from)" />
                <stop offset="1" style="stop-color: var(--special-to)" />
              </linearGradient>
            </defs>
            <path [attr.d]="burst" [attr.fill]="fill" stroke="#fff" stroke-width="1.4"
              stroke-linejoin="round" paint-order="stroke" />
            <path [attr.d]="star" fill="#fff" />
          </svg>
          @for (piece of confetti; track $index) {
            <i [style]="piece.style"></i>
          }
        </span>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
      pointer-events: none;
    }

    /* Bars of a fixed height, scaled from their foot: on the compositor, not the layout. */
    .eq {
      display: inline-flex;
      align-items: flex-end;
      gap: 2px;
      height: 12px;
    }

    .eq i {
      width: 3px;
      height: 12px;
      border-radius: 1px;
      background: linear-gradient(to top, var(--special-from), var(--special-to));
      transform-origin: 50% 100%;
      animation: sign-eq 0.9s ease-in-out infinite;
    }

    .eq i:nth-child(2) {
      animation-delay: -0.3s;
    }

    .eq i:nth-child(3) {
      animation-delay: -0.6s;
    }

    .eq i:nth-child(4) {
      animation-delay: -0.15s;
    }

    .burst {
      position: relative;
      display: inline-flex;
      width: 16px;
      height: 16px;
    }

    .burst svg {
      position: relative;
      width: 16px;
      height: 16px;
      overflow: visible;
      filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45));
      animation: map-pin-pop 4.5s ease-out infinite;
    }

    .rays {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 30px;
      height: 30px;
      margin: -15px 0 0 -15px;
      border-radius: 50%;
      background: repeating-conic-gradient(var(--special-to) 0deg 7deg, transparent 7deg 22.5deg);
      mask: radial-gradient(circle, transparent 0 36%, #000 38% 54%, transparent 72%);
      animation: map-pin-spin 9s linear infinite;
    }

    .burst i {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 4px;
      height: 6px;
      margin: -3px 0 0 -2px;
      border-radius: 1px;
      opacity: 0;
      animation: map-pin-confetti 4.5s cubic-bezier(0.15, 0.7, 0.3, 1) infinite;
    }

    .burst i:nth-of-type(3n) {
      width: 5px;
      height: 5px;
      border-radius: 50%;
    }

    /* With the row's reward: the bars and the pops five times as quick. */
    :host(.hype) .eq i {
      animation-duration: 0.32s;
    }

    :host(.hype) .burst svg,
    :host(.hype) .burst i {
      animation-duration: 0.9s;
    }

    :host(.hype) .rays {
      animation-duration: 1.5s;
    }

    @keyframes sign-eq {
      0%,
      100% {
        transform: scaleY(0.25);
      }
      50% {
        transform: scaleY(1);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .eq i,
      .burst svg,
      .rays {
        animation: none;
      }

      .eq i {
        transform: scaleY(0.66);
      }

      .burst i {
        display: none;
      }
    }
  `,
})
export class SpecialSign {
  readonly kind = input.required<SpecialEventType>();
  /** The row's Ci vado reward is running. */
  readonly hype = input(false, { transform: booleanAttribute });

  protected readonly gradientId = svgId('special-sign');
  protected readonly fill = `url(#${this.gradientId})`;
  protected readonly burst = CONGRESS_BURST;
  protected readonly star = TYPE_GLYPHS.CONGRESS;
  protected readonly confetti = CONFETTI;
}
