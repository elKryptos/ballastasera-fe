import { Component, booleanAttribute, input } from '@angular/core';
import { SpecialEventType } from '../../../core/config/event-types';
import { CONGRESS_BURST, PIN_GLYPHS, PIN_GRADIENTS } from '../../../core/config/map-pins';

/** For each burst's own gradient id: one shared id breaks every one when the first is hidden. */
let nextGradientId = 0;

/** The congress's confetti, each piece fanned upward its own way. */
const CONFETTI = [
  { dx: '-13px', dy: '-12px', color: '#ff3d9a' },
  { dx: '-5px', dy: '-17px', color: '#ffd166' },
  { dx: '4px', dy: '-18px', color: '#ff9f1c' },
  { dx: '12px', dy: '-13px', color: '#2dd4bf' },
  { dx: '16px', dy: '-4px', color: '#ffffff' },
  { dx: '-16px', dy: '-3px', color: '#8b5cf6' },
];

/**
 * What moves by a special night's pill in a Serate row (canvas «Menu rivisto», the Prova): a concert
 * its music, an equalizer of four bars; a congress its pin, small — the burst with its star, rays
 * turning behind it and a hop with confetti every few seconds, as on the map. Livelier while its row's
 * Ci vado reward runs (hype). Decorative; with "Riduci movimento" it sits still.
 */
@Component({
  selector: 'app-special-sign',
  host: { 'aria-hidden': 'true', '[class.hype]': 'hype()' },
  template: `
    @if (kind() === 'CONCERT') {
      <span class="eq"><i></i><i></i><i></i><i></i></span>
    } @else {
      <span class="burst">
        <span class="rays"></span>
        <svg viewBox="0 -0.5 24 24">
          <defs>
            <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" [attr.stop-color]="gradient[0]" />
              <stop offset="1" [attr.stop-color]="gradient[1]" />
            </linearGradient>
          </defs>
          <path [attr.d]="burst" [attr.fill]="'url(#' + gradientId + ')'" stroke="#fff" stroke-width="1.4"
            stroke-linejoin="round" paint-order="stroke" />
          <path [attr.d]="star" fill="#fff" />
        </svg>
        @for (piece of confetti; track $index) {
          <i [style.--dx]="piece.dx" [style.--dy]="piece.dy" [style.background]="piece.color"></i>
        }
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
      pointer-events: none;
    }

    .eq {
      display: inline-flex;
      align-items: flex-end;
      gap: 2px;
      height: 12px;
    }

    .eq i {
      width: 3px;
      height: 4px;
      border-radius: 1px;
      background: linear-gradient(to top, #22d3ee, #a78bfa);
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
      animation: sign-hop 4.5s ease-out infinite;
    }

    .rays {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 30px;
      height: 30px;
      margin: -15px 0 0 -15px;
      border-radius: 50%;
      background: repeating-conic-gradient(#ff9f1c 0deg 7deg, transparent 7deg 22.5deg);
      mask: radial-gradient(circle, transparent 0 36%, #000 38% 54%, transparent 72%);
      animation: sign-turn 9s linear infinite;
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
      animation: sign-pop 4.5s cubic-bezier(0.15, 0.7, 0.3, 1) infinite;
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
        height: 3px;
      }
      50% {
        height: 12px;
      }
    }

    @keyframes sign-hop {
      0%,
      14%,
      100% {
        scale: 1;
      }
      3% {
        scale: 1.28;
      }
      9% {
        scale: 0.94;
      }
    }

    @keyframes sign-turn {
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes sign-pop {
      0% {
        opacity: 0;
        transform: translate(0, 0) scale(0.3) rotate(0deg);
      }
      3% {
        opacity: 1;
      }
      22% {
        opacity: 1;
        transform: translate(var(--dx), var(--dy)) scale(1) rotate(180deg);
      }
      40% {
        opacity: 0;
        transform: translate(var(--dx), calc(var(--dy) + 10px)) scale(0.8) rotate(300deg);
      }
      100% {
        opacity: 0;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .eq i,
      .burst svg,
      .rays {
        animation: none;
      }

      .eq i {
        height: 8px;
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

  protected readonly gradientId = `special-sign-${nextGradientId++}`;
  protected readonly gradient = PIN_GRADIENTS.CONGRESS ?? ['#ff3d9a', '#ff9f1c'];
  protected readonly burst = CONGRESS_BURST;
  protected readonly star = PIN_GLYPHS.CONGRESS;
  protected readonly confetti = CONFETTI;
}
