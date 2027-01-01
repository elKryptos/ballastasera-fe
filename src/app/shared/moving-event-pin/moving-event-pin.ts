import { Component, computed, input } from '@angular/core';
import {
  CONCERT_LIGHTS,
  CONCERT_NOTE,
  CONGRESS_CONFETTI,
  PIN_COLORS,
  PIN_GLYPH_PARTS,
  PIN_GLYPH_PIVOTS,
  PIN_GRADIENTS,
  PIN_HEADS,
  PIN_NIGHT,
  PIN_SHAPES,
} from '../../core/config/map-pins';
import { EventType } from '../../core/models/event.model';
import { svgId } from '../../core/utils/svg-id';

/** A congress's fireworks and a concert's notes, after the map's (FIREWORKS and NOTES in map-pin-icons.ts):
 * no spark goes further than the rest and there's a note less, for the room there is. */
const SPARKS = Array.from({ length: 12 }, (_, i) => ({
  turn: `rotate(${Math.round((i - 5.5) * 15)}deg)`,
  color: CONGRESS_CONFETTI[i % CONGRESS_CONFETTI.length],
  delay: `${(i % 3) * 40}ms`,
}));
const NOTES = [-24, 18, -8].map((lean, i) => ({
  turn: `rotate(${lean}deg)`,
  color: CONCERT_LIGHTS[i % 2],
  delay: `${i * 1200}ms`,
}));

/** A night's map pin making its kind's gesture, off the map: the picked «Tipo» of a proposed night. The
 * motion is the map's own, the .map-pin-* rules in styles.css (still with motion off); .map-pins--close is
 * what lets a pin move there. Its still twin is EventPinIcon. Always 30 x 40, as on the map, its rays, waves,
 * sparks and notes a little closer in: a tile has less room than the map.
 *
 * NOTE: the pin's markup is here and in MapPinIcons.event() (map-pin-icons.ts) both, on purpose: the map
 * hands Leaflet a string, with states this one hasn't (live, open, crowned), and sharing it would mean
 * touching the map. Change a layer or a .map-pin-* class in one and look at the other; the paths, the
 * colours and the motion are shared already (map-pins.ts, styles.css). */
@Component({
  selector: 'app-moving-event-pin',
  host: { class: 'map-pins--close isolate block', 'aria-hidden': 'true' },
  template: `
    <span class="map-pin-wrap map-pin-wrap--{{ type().toLowerCase() }}" [style.color]="lit()"
      [style.--map-pin-from]="gradient()?.[0]" [style.--map-pin-to]="gradient()?.[1]">
      @if (type() === 'CONGRESS') {
        <span class="map-pin-head scale-85"><span class="map-pin-halo"></span><span class="map-pin-rays"></span></span>
      } @else if (type() === 'CONCERT') {
        <span class="map-pin-head scale-85">
          <span class="map-pin-halo"></span><span class="map-pin-sound"></span>
          <span class="map-pin-sound map-pin-sound--2"></span><span class="map-pin-sound map-pin-sound--3"></span>
        </span>
      }
      <span class="map-pin-motion"><span class="map-pin-light">
        <span class="map-pin-aura"></span>
        <svg viewBox="0 0 24 32">
          @if (gradient(); as stops) {
            <defs>
              <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" [attr.stop-color]="stops[0]" />
                <stop offset="1" [attr.stop-color]="stops[1]" />
              </linearGradient>
            </defs>
          }
          <circle cx="12" cy="29.4" r="1.5" [attr.fill]="lit()" />
          <path [attr.d]="shape()" fill="none" [attr.stroke]="paint()" stroke-width="5" stroke-linejoin="round" opacity="0.25" />
          <path [attr.d]="shape()" [attr.fill]="night" [attr.stroke]="paint()" stroke-width="2.2" stroke-linejoin="round" />
          <path [attr.d]="shape()" fill="none" stroke="#fff" stroke-width="0.6" stroke-linejoin="round" opacity="0.95" />
        </svg>
        <span class="map-pin-inner">
          <svg viewBox="0 0 24 32">
            <path [attr.d]="head()" transform="translate(12 10.5) scale(0.8) translate(-12 -10.5)" fill="none"
              [attr.stroke]="paint()" stroke-width="0.9" opacity="0.9" />
          </svg>
        </span>
        @for (part of glyph(); track $index) {
          <span class="map-pin-glyph map-pin-glyph--{{ $index }}" [style.transform-origin]="pivots()[$index]">
            <svg viewBox="0 0 24 32">
              <path [attr.d]="part" fill="#fff" [attr.stroke]="lit()" stroke-width="1" stroke-linejoin="round" paint-order="stroke" />
            </svg>
          </span>
        }
      </span></span>
      @if (type() === 'CONGRESS') {
        <span class="map-pin-head scale-85 map-pin-fireworks">
          @for (spark of sparks; track $index) {
            <span [style.transform]="spark.turn"><i [style.--c]="spark.color" [style.animation-delay]="spark.delay"></i></span>
          }
        </span>
      } @else if (type() === 'CONCERT') {
        <span class="map-pin-head scale-85 map-pin-notes">
          @for (note of notes; track $index) {
            <span [style.transform]="note.turn">
              <span class="map-pin-note" [style.animation-delay]="note.delay">
                <svg viewBox="0 0 10 11"><path [attr.d]="notePath" fill="#fff" [attr.stroke]="note.color" stroke-width="0.8" paint-order="stroke" /></svg>
              </span>
            </span>
          }
        </span>
      }
    </span>
  `,
})
export class MovingEventPin {
  readonly type = input.required<EventType>();

  protected readonly night = PIN_NIGHT;
  protected readonly sparks = SPARKS;
  protected readonly notes = NOTES;
  protected readonly notePath = CONCERT_NOTE;
  protected readonly gradientId = svgId('moving-pin-gradient');
  protected readonly shape = computed(() => PIN_SHAPES[this.type()]);
  protected readonly head = computed(() => PIN_HEADS[this.type()]);
  protected readonly glyph = computed(() => PIN_GLYPH_PARTS[this.type()]);
  protected readonly pivots = computed(() => PIN_GLYPH_PIVOTS[this.type()]);
  protected readonly gradient = computed(() => PIN_GRADIENTS[this.type()] ?? null);
  /** Its light: the gradient's first colour where it has one. */
  protected readonly lit = computed(() => this.gradient()?.[0] ?? PIN_COLORS[this.type()]);
  protected readonly paint = computed(() => (this.gradient() ? `url(#${this.gradientId})` : this.lit()));
}
