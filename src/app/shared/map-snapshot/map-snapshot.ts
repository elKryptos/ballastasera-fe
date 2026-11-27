import { Component, input } from '@angular/core';

/**
 * Static picture of the map over Milano, as a card background where a live
 * map would be pure decoration (the landing's map teaser): a WebP per theme,
 * rendered from /mappa's own styles by scripts/build-map-snapshots.mjs
 * (`pnpm map:snapshots`), so it looks like the real map at the cost of one
 * image — no MapLibre, no tiles. Where the map has to show a real place, use
 * MapPreview instead.
 *
 * Only the current theme's picture is ever downloaded: both themes' <img> are
 * in the DOM, the other one hidden by CSS, and loading="lazy" keeps a hidden
 * image from downloading (and waits until the picture comes near the screen).
 *
 * Size and position come from the classes on the host; the picture covers it.
 */
@Component({
  selector: 'app-map-snapshot',
  template: `
    <img class="snapshot snapshot--dark" [src]="src('dark')" alt="" loading="lazy" decoding="async" />
    <img class="snapshot snapshot--light" [src]="src('light')" alt="" loading="lazy" decoding="async" />
  `,
  styleUrl: './map-snapshot.css',
  host: { 'aria-hidden': 'true' },
})
export class MapSnapshot {
  /** Which picture: each is rendered at the aspect of the box it fills (see
   * VARIANTS in the script). */
  readonly variant = input.required<'landing'>();

  protected src(theme: 'dark' | 'light'): string {
    return `/map-snapshots/${this.variant()}-${theme}.webp`;
  }
}
