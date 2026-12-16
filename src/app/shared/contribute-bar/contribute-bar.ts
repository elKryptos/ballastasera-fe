import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTRIBUTE_TONES, CONTRIBUTE_URLS } from '../../core/config/contribute';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { ContributeBarState } from './contribute-bar-state';

/** «Segnala serata» and «Segnala locale», side by side under the filters of /serate and /lista (D18): what's
 * missing from the list, sent by whoever dances. Signed out too (D19). Nothing with communitySubmissions off.
 * It scrolls away with the list; once it's gone under the top bar, that bar's «+» says «Segnala». */
@Component({
  selector: 'app-contribute-bar',
  imports: [RouterLink],
  host: { class: 'block empty:hidden' },
  templateUrl: './contribute-bar.html',
})
export class ContributeBar {
  /** The city the page shows: the venue's form opens on it. */
  readonly cityId = input<number | null>(null);

  protected readonly enabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.communitySubmissions);
  protected readonly choices = computed(() => {
    const city = this.cityId();
    return [
      {
        label: 'Segnala serata',
        hint: 'Ne manca una?',
        url: CONTRIBUTE_URLS.night,
        query: {},
        ...CONTRIBUTE_TONES.night,
      },
      {
        label: 'Segnala locale',
        hint: 'Scuola o club nuovo',
        url: CONTRIBUTE_URLS.venue,
        query: city ? { city } : {},
        ...CONTRIBUTE_TONES.venue,
      },
    ];
  });

  constructor() {
    if (!this.enabled) return;
    const state = inject(ContributeBarState);
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    // Browser only. Gone means above the viewport less the top bar's 3rem, not just off its bottom edge.
    afterNextRender(() => {
      const observer = new IntersectionObserver(
        ([entry]) => state.passed.set(!entry.isIntersecting && entry.boundingClientRect.top < 0),
        { rootMargin: '-48px 0px 0px 0px' },
      );
      observer.observe(host);
      destroyRef.onDestroy(() => {
        observer.disconnect();
        state.passed.set(false);
      });
    });
  }
}
