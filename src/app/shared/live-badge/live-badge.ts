import { Component } from '@angular/core';

/**
 * The LIVE badge: white on --color-live, its dot blinking (.live-dot in styles.css). "Live" unless
 * given other words ("Live · fino alle 01:20"). The lists' cards, the map's card, the Serate rows and
 * Le tue serate; where it sits (ml-auto, self-start…) is the caller's.
 */
@Component({
  selector: 'app-live-badge',
  template: `<span class="live-dot size-1.5 rounded-full bg-current" aria-hidden="true"></span><ng-content>Live</ng-content>`,
  host: {
    class:
      'inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-live px-2 py-0.5 text-[0.6875rem] font-extrabold tracking-[0.03em] text-white uppercase',
  },
})
export class LiveBadge {}
