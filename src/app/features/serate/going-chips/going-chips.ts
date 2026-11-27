import { Component, computed, inject, input, output } from '@angular/core';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { ToastService } from '../../../core/services/toast.service';
import { injectPageShare } from '../../../core/utils/page-share';
import { injectPartnerMark } from '../../../core/utils/partner-mark';

/**
 * What follows "Ci vado" under a night of the Serate tab, in a row that scrolls sideways: Cerco
 * qualcuno (social: the same mark as on the night's page), Invita (social: the night's invite sheet,
 * which the page opens), Condividi (the phone's own share sheet, else the link copied), and the rides,
 * shown but off until they exist ("Presto").
 */
@Component({
  selector: 'app-going-chips',
  template: `
    <div class="ev-scroll-row -mx-0.5 flex gap-2 overflow-x-auto px-0.5 pt-2 pb-0.5" role="group" aria-label="Dopo Ci vado">
      @if (socialEnabled) {
      <button type="button" class="going-chip going-chip-partner" [attr.aria-pressed]="partner.on()"
        [disabled]="partner.saving()" (click)="togglePartner()">
        <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M16 14.2c2.8.3 5 2.6 5 5.8" />
        </svg>
        {{ partner.on() ? 'Cerchi qualcuno' : 'Cerco qualcuno' }}
      </button>
      <button type="button" class="going-chip" aria-haspopup="dialog" (click)="inviteRequested.emit()">
        <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 12h12M12 6l6 6-6 6" />
        </svg>
        Invita
      </button>
      }
      <button type="button" class="going-chip" (click)="share()">
        <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
        {{ pageShare.copied() ? 'Link copiato' : 'Condividi' }}
      </button>
      @for (ride of rides; track ride) {
      <button type="button" class="going-chip going-chip-soon" disabled>
        {{ ride }}<span class="text-[0.6875rem] font-extrabold uppercase">Presto</span>
      </button>
      }
    </div>
  `,
  styles: `
    .going-chip {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      gap: 0.375rem;
      height: 2.25rem;
      padding: 0 0.75rem;
      border: 1px solid var(--ev-edge);
      border-radius: 999px;
      background: var(--ev-surface);
      color: var(--ev-text);
      font-size: 0.8125rem;
      font-weight: 700;
      white-space: nowrap;
      cursor: pointer;
    }
    .going-chip-partner[aria-pressed='true'] {
      border-color: var(--color-amber);
      background: color-mix(in srgb, var(--color-amber) 14%, transparent);
      color: var(--color-amber);
    }
    .going-chip-soon {
      border-style: dashed;
      color: var(--ev-soft);
      cursor: default;
    }
  `,
  host: { class: 'block' },
})
export class GoingChips {
  private readonly toasts = inject(ToastService);

  readonly event = input.required<EventCardDto>();
  /** "Invita" was tapped: the page opens the night's invite sheet. */
  readonly inviteRequested = output<void>();

  protected readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  /** Shown only once the visitor goes: the chips themselves are only there then. */
  protected readonly partner = injectPartnerMark(
    computed(() => this.event().id),
    computed(() => this.socialEnabled),
  );
  protected readonly pageShare = injectPageShare();
  protected readonly rides = ['Offro passaggio', 'Cerco passaggio'];

  protected togglePartner(): void {
    const on = !this.partner.on();
    this.partner.toggle();
    this.toasts.show(on ? 'Cerchi qualcuno: ti trova chi cerca anche lui.' : 'Non cerchi più nessuno.');
  }

  protected share(): void {
    void this.pageShare.share(this.event().title, `/evento/${this.event().id}`);
  }
}
