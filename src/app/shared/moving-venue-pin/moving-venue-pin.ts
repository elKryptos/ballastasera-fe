import { Component, booleanAttribute, computed, input } from '@angular/core';
import { VENUE_GLYPH_FIT, VENUE_GLYPH_PARTS, venueGlyphFill, venueGlyphPivot } from '../../core/config/map-pins';
import { VenueType } from '../../core/models/venue.model';
import { VenuePinIcon } from '../event-filters/pin-icons';

/** A calm one's gesture comes round every this many seconds (the calm-* animations below). */
const CALM_S = 7;
/** How long after the one before it each calm one makes its own: in a list they take turns. */
const TURN_S = 1.7;
let calmTurns = 0;

/** A venue's round badge (VenuePinIcon) making its glyph's gesture, as its kind's night pin does: the cap is
 * thrown, the ball swings, the glass toasts, fork and knife meet; a house's door lights up. On the map pins' own
 * keyframes (styles.css), each part an HTML layer, never inside the svg, for the compositor to move. Calm, in a
 * list: a short gesture every CALM_S, each in its turn. Decorative; with "Riduci movimento" it sits still. */
@Component({
  selector: 'app-moving-venue-pin',
  imports: [VenuePinIcon],
  host: {
    class: 'relative block shrink-0',
    'aria-hidden': 'true',
    '[attr.data-kind]': 'type()',
    '[class.calm]': 'calm()',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.--turn]': 'turn()',
  },
  template: `
    <app-venue-pin-icon class="absolute inset-0" [type]="type()" [size]="size()" [bare]="true" />
    @for (part of parts(); track $index) {
      <span class="part part-{{ $index }}" [style.transform-origin]="part.pivot">
        <svg viewBox="0 0 24 24"><path [attr.d]="part.path" [attr.transform]="fit" [attr.fill]="part.fill" /></svg>
      </span>
    }
  `,
  styles: `
    /* In a long list, only the ones in view are drawn and move: each moving part is a layer for the phone's GPU.
    The margin is for the halo and the gestures, which reach past the box. */
    :host(.calm) {
      content-visibility: auto;
      overflow-clip-margin: 6px;
    }

    .part {
      position: absolute;
      inset: 0;
    }

    .part svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
    }

    :host([data-kind='SCHOOL']) .part {
      animation: map-pin-toss 2.4s cubic-bezier(0.3, 0.7, 0.4, 1) infinite;
    }

    :host([data-kind='CLUB']) .part-0 {
      animation: map-pin-swing 1.8s ease-in-out infinite alternate;
    }

    :host([data-kind='CLUB']) .part-1 {
      animation: map-pin-twinkle 1.6s ease-in-out infinite;
    }

    :host([data-kind='BAR']) .part {
      animation: map-pin-cheers 2.6s ease-in-out infinite;
    }

    :host([data-kind='RESTAURANT']) .part-0 {
      animation: map-pin-clink 2.2s ease-in-out infinite;
    }

    :host([data-kind='RESTAURANT']) .part-1 {
      animation: map-pin-clink-back 2.2s ease-in-out infinite;
    }

    :host([data-kind='OTHER']) .part-1 {
      animation: map-pin-lamp 4s ease-in-out infinite;
    }

    :host(.calm[data-kind='SCHOOL']) .part {
      animation: calm-toss 7s ease-in-out var(--turn) infinite;
    }

    :host(.calm[data-kind='CLUB']) .part-0 {
      animation: calm-swing 7s ease-in-out var(--turn) infinite;
    }

    :host(.calm[data-kind='CLUB']) .part-1 {
      animation: none;
    }

    :host(.calm[data-kind='BAR']) .part {
      animation: calm-cheers 7s ease-in-out var(--turn) infinite;
    }

    :host(.calm[data-kind='RESTAURANT']) .part-0 {
      animation: calm-clink 7s ease-in-out var(--turn) infinite;
    }

    :host(.calm[data-kind='RESTAURANT']) .part-1 {
      animation: calm-clink-back 7s ease-in-out var(--turn) infinite;
    }

    :host(.calm[data-kind='OTHER']) .part-1 {
      animation: map-pin-lamp 7s ease-in-out var(--turn) infinite;
    }

    @keyframes calm-toss {
      0%,
      16%,
      100% {
        transform: none;
      }
      7% {
        transform: translateY(-3px) rotate(-16deg);
      }
      12% {
        transform: translateY(-0.5px) rotate(5deg);
      }
    }

    @keyframes calm-swing {
      0%,
      20%,
      100% {
        transform: none;
      }
      4% {
        transform: rotate(-16deg);
      }
      9% {
        transform: rotate(14deg);
      }
      14% {
        transform: rotate(-8deg);
      }
    }

    @keyframes calm-cheers {
      0%,
      16%,
      100% {
        transform: none;
      }
      7% {
        transform: rotate(-20deg) translateY(-1px);
      }
      12% {
        transform: rotate(6deg);
      }
    }

    @keyframes calm-clink {
      0%,
      15%,
      100% {
        transform: none;
      }
      7% {
        transform: rotate(16deg);
      }
    }

    @keyframes calm-clink-back {
      0%,
      15%,
      100% {
        transform: none;
      }
      7% {
        transform: rotate(-16deg);
      }
    }

    /* The animations top-level, only turned off here (as in swipe-row.css). */
    @media (prefers-reduced-motion: reduce) {
      .part {
        animation: none !important;
      }
    }
  `,
})
export class MovingVenuePin {
  readonly type = input.required<VenueType>();
  /** Its width and height, in px. */
  readonly size = input(40);
  /** In a list: now and then, in its turn. */
  readonly calm = input(false, { transform: booleanAttribute });

  protected readonly fit = VENUE_GLYPH_FIT;
  protected readonly parts = computed(() => {
    const type = this.type();
    return VENUE_GLYPH_PARTS[type].map((path, i) => ({ path, pivot: venueGlyphPivot(type, i), fill: venueGlyphFill(type, i) }));
  });

  private readonly place = calmTurns++;
  /** Behind zero: a list just in is already mid-round, with no wait before the first. */
  protected readonly turn = computed(() => (this.calm() ? `${(((this.place * TURN_S) % CALM_S) - CALM_S).toFixed(1)}s` : null));
}
