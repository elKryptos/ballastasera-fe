import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTRIBUTE_URLS } from '../../core/config/contribute';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { FeatureFlagService } from '../../core/services/feature-flag.service';

/** «Manca una serata? Segnalala», at the end of /serate and /lista, empty ones too (D18). Nothing with
 * communitySubmissions off. */
@Component({
  selector: 'app-missing-night-card',
  imports: [RouterLink],
  host: { class: 'block empty:hidden' },
  template: `
    @if (enabled) {
    <a [routerLink]="url"
      class="flex flex-col gap-1 rounded-[1.125rem] border border-dashed border-(--ev-edge) px-4 py-3.5 text-(--ev-text) no-underline">
      <span class="font-display text-[0.9375rem] font-extrabold">Manca una serata?</span>
      <span class="text-[0.8125rem] leading-snug text-(--ev-soft)">
        Segnalala: bastano il locale, il giorno e l'ora. <b class="text-(--ev-like)">Segnala una serata</b>
      </span>
    </a>
    }
  `,
})
export class MissingNightCard {
  protected readonly enabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.communitySubmissions);
  protected readonly url = CONTRIBUTE_URLS.night;
}
