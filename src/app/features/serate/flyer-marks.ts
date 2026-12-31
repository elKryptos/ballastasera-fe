import { Component, input } from '@angular/core';
import { HEART_PATH } from '../../core/config/icons';
import { FreshMarks } from './fresh-marks';

/**
 * What's done, on the corners of a Serate v2 night's flyer: Ci vado's ✓ and «Cerco partner» at the bottom, the ♥
 * at the top, all three alike. In its row, in the open card and in the desktop panel, inside whatever holds the
 * flyer (positioned). Just said, each leaps in (FreshMarks); else it's simply there. For a screen reader the
 * buttons say it already.
 */
@Component({
  selector: 'app-flyer-marks',
  host: { class: 'contents', 'aria-hidden': 'true', '[attr.data-size]': 'size()' },
  template: `
    @if (going()) {
    <span class="mark mark-going" [class.mark-leap]="fresh().going()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 12.5l4 4L18 8" />
      </svg>
    </span>
    }
    @if (liked()) {
    <span class="mark mark-like" [class.mark-leap]="fresh().like()">
      <svg viewBox="0 0 24 24" fill="currentColor"><path [attr.d]="heart" /></svg>
    </span>
    }
    @if (fresh().partnerShown()) {
    <span class="mark mark-partner" [class.mark-leap]="fresh().partner()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="9" cy="8" r="3.5" />
        <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M16 14.2c2.8.3 5 2.6 5 5.8" />
      </svg>
    </span>
    }
  `,
  styles: `
    :host {
      --size: 1.625rem;
      --ring: 3px;
      --hang: -0.4375rem;
      --icon: 0.875rem;
      --leap: 1.7;
    }

    :host([data-size='card']) {
      --size: 2.5rem;
      --ring: 4px;
      --hang: -0.5rem;
      --icon: 1.1875rem;
      --leap: 1.45;
    }

    :host([data-size='panel']) {
      --size: 2.875rem;
      --ring: 4px;
      --hang: -0.625rem;
      --icon: 1.4375rem;
      --leap: 1.45;
    }

    /* Ringed in night ink, in a gradient (--badge) with its glow. */
    .mark {
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      width: var(--size);
      height: var(--size);
      border: var(--ring) solid var(--ev-going-mark);
      border-radius: 50%;
      background: var(--badge);
      color: var(--ink);
      box-shadow: 0 0 12px var(--glow);
    }

    .mark > svg {
      width: var(--icon);
      height: var(--icon);
    }

    /* Each leaps from its own corner, over the flyer: nearer the row's edge, the row's clip would cut it.
    The ✓'s is gold into rose, a special night's in its own (styles.css). */
    .mark-going {
      --badge: var(--go-badge);
      --ink: var(--go-badge-ink);
      --glow: var(--go-glow);
      right: var(--hang);
      bottom: var(--hang);
      transform-origin: 100% 100%;
    }

    .mark-like {
      --badge: linear-gradient(135deg, #ff8fab, var(--ev-like-on) 75%);
      --ink: #ffffff;
      --glow: rgba(255, 77, 109, 0.75);
      top: var(--hang);
      right: var(--hang);
      transform-origin: 100% 0;
    }

    .mark-partner {
      --badge: linear-gradient(135deg, #a7f7e6, var(--color-mint) 70%);
      --ink: #1b1819;
      --glow: color-mix(in srgb, var(--color-mint) 75%, transparent);
      bottom: var(--hang);
      left: var(--hang);
      transform-origin: 0 100%;
    }

    .mark-leap {
      animation: mark-leap 0.6s cubic-bezier(0.3, 1.5, 0.5, 1) both;
    }

    @keyframes mark-leap {
      0% {
        transform: scale(0) rotate(-40deg);
      }
      55% {
        transform: scale(var(--leap)) rotate(10deg);
      }
      75% {
        transform: scale(0.9) rotate(-4deg);
      }
      100% {
        transform: scale(1) rotate(0deg);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .mark-leap {
        animation: none;
      }
    }
  `,
})
export class FlyerMarks {
  readonly size = input.required<'row' | 'card' | 'panel'>();
  readonly going = input.required<boolean>();
  readonly liked = input.required<boolean>();
  /** Which leap in, and whether «Cerco partner»'s is there. */
  readonly fresh = input.required<FreshMarks>();

  protected readonly heart = HEART_PATH;
}
