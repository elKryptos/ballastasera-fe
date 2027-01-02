import { Component, computed, input } from '@angular/core';
import { EventType } from '../../core/models/event.model';
import { VenueType } from '../../core/models/venue.model';
import {
  PIN_COLORS,
  PIN_GLYPHS,
  PIN_GRADIENTS,
  PIN_HEADS,
  PIN_NIGHT,
  PIN_SHAPES,
  VENUE_GLYPH_FIT,
  VENUE_GLYPH_PARTS,
  VENUE_PIN_COLORS,
  venueGlyphFill,
} from '../../core/config/map-pins';
import { svgId } from '../../core/utils/svg-id';

/** An event type's map pin, drawn small — the Filtri dialog's "Tipo di
 * serata" chips double as the map's legend, cards without a flyer show it
 * in its place, the event page drops it on its mini-map, the landing lists
 * it in its legend, and the welcome page decorates with it. The real
 * markers' neon sign (MapPinIcons.event()), still: its type's tube and lit
 * dot round a night body, the glyph white-hot with an edge in its colour, a
 * special night's gradient included; the inner tube only from 32px up,
 * smaller it's a smudge. A page passing its own fill (welcome, with its
 * theme tokens) gets the pin solid, in that fill. */
@Component({
  selector: 'app-event-pin-icon',
  template: `
    <svg viewBox="0 0 24 32" [attr.width]="width()" [attr.height]="size()" overflow="visible" aria-hidden="true">
      @if (gradient(); as stops) {
        <defs>
          <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" [attr.stop-color]="stops[0]" />
            <stop offset="1" [attr.stop-color]="stops[1]" />
          </linearGradient>
        </defs>
      }
      @if (fill(); as solid) {
        <path [attr.d]="shape()" [attr.fill]="solid" />
        <path [attr.d]="glyph()" [attr.fill]="glyphFill()" />
      } @else {
        <g [style.filter]="glow()">
          <circle cx="12" cy="29.4" r="1.5" [attr.fill]="color()" />
          <path [attr.d]="shape()" [attr.fill]="night" [attr.stroke]="color()" stroke-width="2.2" stroke-linejoin="round" />
          @if (size() >= 32) {
            <path
              [attr.d]="head()"
              transform="translate(12 10.5) scale(0.8) translate(-12 -10.5)"
              fill="none"
              [attr.stroke]="color()"
              stroke-width="0.9"
              opacity="0.9"
            />
          }
          <path
            [attr.d]="glyph()"
            [attr.fill]="glyphFill()"
            [attr.stroke]="lit()"
            stroke-width="1"
            stroke-linejoin="round"
            paint-order="stroke"
          />
        </g>
      }
    </svg>
  `,
  host: { class: 'inline-flex shrink-0' },
})
export class EventPinIcon {
  readonly type = input.required<EventType>();
  /** Height in px; the pin is 3:4. */
  readonly size = input(20);
  /** The map's colour for the type unless a page passes its own (welcome
   * passes its theme tokens, which change with the light theme). */
  readonly fill = input<string | null>(null);
  readonly glyphFill = input('#fff');

  protected readonly gradientId = svgId('event-pin-gradient');
  protected readonly night = PIN_NIGHT;
  protected readonly width = computed(() => (this.size() * 3) / 4);
  protected readonly shape = computed(() => PIN_SHAPES[this.type()]);
  protected readonly head = computed(() => PIN_HEADS[this.type()]);
  protected readonly glyph = computed(() => PIN_GLYPHS[this.type()]);
  /** Its light: the gradient's first colour where it has one. */
  protected readonly lit = computed(() => PIN_GRADIENTS[this.type()]?.[0] ?? PIN_COLORS[this.type()]);
  /** A glow in it, scaled with the pin (a glow sized for the map's pin
   * swallows a 16px one). */
  protected readonly glow = computed(() => `drop-shadow(0 0 ${Math.max(1, this.size() / 16).toFixed(1)}px ${this.lit()})`);
  /** The type's gradient, unless a page passes its own fill. */
  protected readonly gradient = computed(() => (this.fill() ? null : (PIN_GRADIENTS[this.type()] ?? null)));
  protected readonly color = computed(
    () => this.fill() ?? (this.gradient() ? `url(#${this.gradientId})` : PIN_COLORS[this.type()]),
  );
}

/** A venue's round map badge, for the "Sulla mappa" legend, the venue card
 * and the venue page's mini-map: a neon sign as the event pins', with no point
 * (a place, not a night). Still; MovingVenuePin makes its glyph's gesture. The
 * map's own (MapPinIcons.venue()) is the same drawing: change both. */
@Component({
  selector: 'app-venue-pin-icon',
  template: `
    <svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" overflow="visible" aria-hidden="true">
      <circle cx="12" cy="12" r="10.4" fill="none" [attr.stroke]="color()" stroke-width="4.4" opacity="0.25" />
      <circle cx="12" cy="12" r="10.4" [attr.fill]="night" [attr.stroke]="color()" stroke-width="2" />
      <!-- Its white-hot core, from the map's size up: smaller it's a smudge. -->
      @if (size() >= 26) {
        <circle cx="12" cy="12" r="10.4" fill="none" stroke="#fff" stroke-width="0.6" opacity="0.95" />
      }
      @if (!bare()) {
        <g [attr.transform]="fit">
          @for (part of glyph(); track $index) {
            <path [attr.d]="part" [attr.fill]="glyphFill(type(), $index)" />
          }
        </g>
      }
    </svg>
  `,
  host: { class: 'inline-flex shrink-0' },
})
export class VenuePinIcon {
  readonly type = input.required<VenueType>();
  readonly size = input(16);
  /** Its sign with no glyph: MovingVenuePin draws it over, in layers that move. */
  readonly bare = input(false);

  protected readonly night = PIN_NIGHT;
  protected readonly fit = VENUE_GLYPH_FIT;
  protected readonly glyphFill = venueGlyphFill;
  protected readonly glyph = computed(() => VENUE_GLYPH_PARTS[this.type()]);
  protected readonly color = computed(() => VENUE_PIN_COLORS[this.type()]);
}
