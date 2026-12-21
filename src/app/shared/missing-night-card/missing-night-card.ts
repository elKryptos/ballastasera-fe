import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTRIBUTE_URLS } from '../../core/config/contribute';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { FeatureFlagService } from '../../core/services/feature-flag.service';

/** «Manca una serata?», at the end of /serate and /lista, empty ones too (D18): the gap a flyer would
 * fill, and the two things that can be missing, a night or a venue (Serate v2, phase 6). Nothing with
 * communitySubmissions off. */
@Component({
  selector: 'app-missing-night-card',
  imports: [RouterLink],
  host: { class: 'block empty:hidden' },
  template: `
    @if (enabled) {
    <div class="flex flex-col gap-4 rounded-3xl bg-(--ev-surface) px-3 pt-4 pb-3">
      <div class="flex items-center gap-3">
        <span class="flex h-15.5 w-12.5 shrink-0 items-center justify-center rounded-[0.875rem] border-2 border-dashed border-(--ev-like) text-(--ev-like)"
          aria-hidden="true">
          <svg viewBox="0 0 24 24" class="size-5.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
        <div class="min-w-0 flex-1">
          <p class="font-display text-[1.1875rem] leading-5.75 font-extrabold">Manca una serata?</p>
          <p class="mt-0.75 text-sm leading-4.75 text-(--ev-soft)">Bastano il locale, il giorno e l'ora.</p>
        </div>
      </div>
      <div class="flex gap-2">
        <a [routerLink]="nightUrl" class="choice">
          <svg viewBox="0 0 24 24" class="size-4.5 shrink-0 text-(--ev-like)" fill="none" stroke="currentColor" stroke-width="2.8"
            stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Segnala serata
        </a>
        <a [routerLink]="venueUrl" [queryParams]="venueQuery()" class="choice">
          <svg viewBox="0 0 24 24" class="size-4.5 shrink-0 text-(--ev-place)" fill="none" stroke="currentColor" stroke-width="2.2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
            <circle cx="12" cy="10" r="2.3" />
          </svg>
          Segnala locale
        </a>
      </div>
    </div>
    }
  `,
  styles: `
    .choice {
      display: flex;
      flex: 1 1 0;
      min-width: 0;
      height: 2.75rem;
      align-items: center;
      justify-content: center;
      gap: 0.4375rem;
      border: 1px solid var(--ev-edge);
      border-radius: 0.875rem;
      background: var(--ev-raised);
      color: var(--ev-text);
      font-size: 0.875rem;
      font-weight: 700;
      white-space: nowrap;
      text-decoration: none;
    }
  `,
})
export class MissingNightCard {
  /** The city the page shows: the venue's form opens on it. */
  readonly cityId = input<number | null>(null);

  protected readonly enabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.communitySubmissions);
  protected readonly nightUrl = CONTRIBUTE_URLS.night;
  protected readonly venueUrl = CONTRIBUTE_URLS.venue;
  protected readonly venueQuery = computed(() => {
    const city = this.cityId();
    return city ? { city } : {};
  });
}
