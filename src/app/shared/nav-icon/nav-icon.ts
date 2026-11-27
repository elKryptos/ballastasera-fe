import { Component, input } from '@angular/core';

/** Every place the navigation leads, by the name its icon goes by. */
export type NavIconName =
  | 'serate'
  | 'mappa'
  | 'amici'
  | 'le-tue-serate'
  | 'avvisi'
  | 'scuole'
  | 'impara'
  | 'playlist'
  | 'pubblica'
  | 'pubblicate'
  | 'admin'
  | 'account'
  | 'lingua'
  | 'caffe'
  | 'esci';

/**
 * The navigation's icons, drawn once for every menu that shows them: the desktop rail, the bottom
 * bar and the Tu tab. Stroke icons in currentColor, so the colour comes from the host's text colour
 * and the size from its width and height (the svg fills it). Serate is a disco ball, not the moon:
 * the moon is the dark theme's switch.
 */
@Component({
  selector: 'app-nav-icon',
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
      stroke-linejoin="round" aria-hidden="true">
      @switch (name()) {
      @case ('serate') {
      <path d="M12 2v2.5" />
      <circle cx="12" cy="13.5" r="8" />
      <path d="M4 13.5h16M5.3 9.5h13.4M5.3 17.5h13.4" />
      <path d="M12 5.5c-2.6 2.3-3.9 5-3.9 8s1.3 5.7 3.9 8M12 5.5c2.6 2.3 3.9 5 3.9 8s-1.3 5.7-3.9 8" />
      }
      @case ('mappa') {
      <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" />
      <path d="M9 4v14M15 6v14" />
      }
      @case ('amici') {
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 14.2c2.8.3 5 2.6 5 5.8" />
      }
      @case ('le-tue-serate') {
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
      <path d="M12 18.4s-3.2-1.9-3.2-4.2a1.7 1.7 0 0 1 3.2-.8 1.7 1.7 0 0 1 3.2.8c0 2.3-3.2 4.2-3.2 4.2z" />
      }
      @case ('avvisi') {
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 21h4" />
      @if (dot()) {
      <circle class="bell-dot" cx="18" cy="5.5" r="3.5" />
      }
      }
      @case ('scuole') {
      <path d="M12 2.5 4.5 5.4v6.3c0 5.2 3.5 8.7 7.5 10.3 4-1.6 7.5-5.1 7.5-10.3V5.4z" />
      <path d="M12 8.2 7.6 10l4.4 1.8 4.4-1.8zM9.4 11v2.1c0 .7 1.2 1.3 2.6 1.3s2.6-.6 2.6-1.3V11" />
      }
      @case ('impara') {
      <path d="M5 3l14 9-14 9z" />
      }
      @case ('playlist') {
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
      }
      @case ('pubblica') {
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5" />
      }
      @case ('pubblicate') {
      <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
      }
      @case ('admin') {
      <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
      }
      @case ('account') {
      <path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
      <circle cx="12" cy="7.5" r="3.75" />
      }
      @case ('lingua') {
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" />
      }
      @case ('caffe') {
      <path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3" />
      }
      @case ('esci') {
      <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" />
      }
      }
    </svg>
  `,
  styles: ':host { display: block; flex-shrink: 0; } svg { display: block; width: 100%; height: 100%; }',
})
export class NavIcon {
  readonly name = input.required<NavIconName>();
  /** "avvisi" only: the rose dot in its corner while there's something unread (.bell-dot in styles.css). */
  readonly dot = input(false);
}
