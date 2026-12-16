import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTRIBUTE_URLS } from '../../core/config/contribute';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { FeatureFlagService } from '../../core/services/feature-flag.service';

/** «Segnala serata» and «Segnala locale», side by side under the filters of /serate and /lista (D18): what's
 * missing from the list, sent by whoever dances. Signed out too (D19). Nothing with communitySubmissions off. */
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
        tone: 'border-(--ev-like)/35 bg-(--ev-like-bg) text-(--ev-like)',
        dot: 'bg-rose text-(--ev-on-rose)',
      },
      {
        label: 'Segnala locale',
        hint: 'Scuola o club nuovo',
        url: CONTRIBUTE_URLS.venue,
        query: city ? { city } : {},
        tone: 'border-(--ev-zone-on-text)/35 bg-(--ev-zone-on-bg) text-(--ev-zone-on-text)',
        dot: 'bg-(--ev-badge-bg) text-(--ev-badge-text)',
      },
    ];
  });
}
