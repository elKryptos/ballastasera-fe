import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTRIBUTE_URLS } from '../../core/config/contribute';

/** The two things that can be missing, a night or a venue, side by side: the same in «Manca una serata?»
 * (MissingNightCard) and in «Cosa manca?» (ContributeSheet). The night's stands out in the inverted pair of
 * the «Segnala» on top of /serate; the venue's stays quiet. */
@Component({
  selector: 'app-contribute-choices',
  imports: [RouterLink],
  host: { class: 'flex gap-2' },
  template: `
    <a [routerLink]="nightUrl" [queryParams]="{ giorno: day() }" class="choice night" (click)="chosen.emit()">
      <svg viewBox="0 0 24 24" class="size-4.5 shrink-0 text-(--ev-invert-link)" fill="none" stroke="currentColor" stroke-width="2.8"
        stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      Segnala serata
    </a>
    <a [routerLink]="venueUrl" [queryParams]="{ city: cityId() }" class="choice" (click)="chosen.emit()">
      <svg viewBox="0 0 24 24" class="size-4.5 shrink-0 text-(--ev-place)" fill="none" stroke="currentColor" stroke-width="2.2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
        <circle cx="12" cy="10" r="2.3" />
      </svg>
      Segnala locale
    </a>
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

    .night {
      border-color: var(--ev-primary);
      background: var(--ev-primary);
      color: var(--ev-on-primary);
    }
  `,
})
export class ContributeChoices {
  /** What each form opens with, null for nothing: the night's day (?giorno=2026-12-21), the venue's city. */
  readonly day = input<string | null>(null);
  readonly cityId = input<number | null>(null);
  /** One was followed. */
  readonly chosen = output<void>();

  protected readonly nightUrl = CONTRIBUTE_URLS.night;
  protected readonly venueUrl = CONTRIBUTE_URLS.venue;
}
