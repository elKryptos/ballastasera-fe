import { Component, inject, input } from '@angular/core';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { ContributeChoices } from '../contribute-choices/contribute-choices';
import { FlyerFan } from '../flyer-fan/flyer-fan';

/** «Manca una serata?», at the end of /serate and /lista, empty ones too (D18): the gap a flyer would
 * fill, before two of the city's (FlyerFan), and the two things that can be missing, a night or a venue
 * (Serate v2, phase 6). Nothing with communitySubmissions off. */
@Component({
  selector: 'app-missing-night-card',
  imports: [ContributeChoices, FlyerFan],
  host: { class: 'block empty:hidden' },
  template: `
    @if (enabled) {
    <div class="flex flex-col gap-4 rounded-3xl bg-(--ev-surface) px-3 pt-4 pb-3">
      <div class="flex items-center gap-3">
        <app-flyer-fan small [cityId]="cityId()" />
        <div class="min-w-0 flex-1">
          <p class="font-display text-[1.1875rem] leading-5.75 font-extrabold text-balance">Manca una serata?</p>
          <p class="mt-0.75 text-sm leading-4.75 text-balance text-(--ev-soft)">Bastano il locale, il giorno e l'ora.</p>
        </div>
      </div>
      <app-contribute-choices [cityId]="cityId()" />
    </div>
    }
  `,
})
export class MissingNightCard {
  /** The city the page shows: its flyers in the fan, and the venue's form opens on it. */
  readonly cityId = input<number | null>(null);

  protected readonly enabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.communitySubmissions);
}
