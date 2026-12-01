import { Component, inject, input, output, signal } from '@angular/core';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { ToastService } from '../../../core/services/toast.service';
import { injectPageShare } from '../../../core/utils/page-share';
import { PartnerMark } from '../../../core/utils/partner-mark';
import { PartnerConfirm } from '../partner-confirm/partner-confirm';

/**
 * What follows "Ci vado" at the foot of a night's row in the Serate tab (canvas, the Prova), each in its
 * own solid colour, in a row
 * that scrolls sideways and fades out on the right: Cerco qualcuno (social: the row's own mark, the same
 * as on the night's page; turned on through PartnerConfirm, which says what it does, off at once), Invita (social: the night's invite sheet, which the page opens), Condividi
 * (the phone's own share sheet, else the link copied), and the rides, dashed and off until they exist
 * ("Presto").
 */
@Component({
  selector: 'app-going-chips',
  imports: [PartnerConfirm],
  template: `
    <div class="chips ev-scroll-row" role="group" aria-label="Dopo Ci vado" [class.chips-in]="celebrate()">
      @if (socialEnabled) {
      <button type="button" class="chip chip-partner" [attr.aria-pressed]="partner().on()"
        [disabled]="partner().saving()" (click)="togglePartner()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
          stroke-linejoin="round" aria-hidden="true">
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M16 14.2c2.8.3 5 2.6 5 5.8" />
        </svg>
        {{ partner().on() ? 'Cerchi qualcuno' : 'Cerco qualcuno' }}
      </button>
      <button type="button" class="chip chip-invite" aria-haspopup="dialog" (click)="inviteRequested.emit()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
          stroke-linejoin="round" aria-hidden="true">
          <path d="M21 3L10 14" />
          <path d="M21 3l-7 18-4-7-7-4z" />
        </svg>
        Invita
      </button>
      }
      <button type="button" class="chip chip-share" (click)="share()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
          stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3v12" />
          <path d="M7 8l5-5 5 5" />
          <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
        {{ pageShare.copied() ? 'Link copiato' : 'Condividi' }}
      </button>
      @for (ride of rides; track ride) {
      <button type="button" class="chip chip-soon" disabled>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
          stroke-linejoin="round" aria-hidden="true">
          <path d="M4.5 16V12.8l1.8-4.4a1.6 1.6 0 0 1 1.5-1h8.4a1.6 1.6 0 0 1 1.5 1l1.8 4.4V16z" />
          <path d="M4.5 12.8h15" />
          <path d="M7.5 16v2M16.5 16v2" />
        </svg>
        {{ ride }}<span class="soon">Presto</span>
      </button>
      }
    </div>

    <!-- Made the first time it's wanted, then kept (its closing slide needs it there): not one sheet
        per gone-to row, most never opened. -->
    @if (confirmMade()) {
    <app-partner-confirm [(open)]="confirmOpen" [event]="event()" (confirmed)="turnPartnerOn()" />
    }
  `,
  styles: `
    /* Each chip its own colour, solid (canvas, «Ci vado · la ricompensa»): by night the map's pin
    colours with dark text, by day deeper ones with white. Cerco qualcuno is the partner green, as
    its mark on the flyer and the dot in «Chi ci va». */
    :host {
      --chip-invite: #a78bfa;
      --chip-share: #ffa24c;
      --chip-on-colour: #1b1819;
      display: block;
      border-top: 1px solid color-mix(in srgb, var(--color-rose) 25%, transparent);
    }
    :host-context([data-theme='light']) {
      --chip-invite: #6d28d9;
      --chip-share: #c2410c;
      --chip-on-colour: #ffffff;
    }
    .chips {
      display: flex;
      gap: 0.375rem;
      padding: 0.5rem 1.75rem 0.5rem 0.5rem;
      overflow-x: auto;
      touch-action: pan-x;
      mask-image: linear-gradient(to right, #000 82%, transparent);
    }
    .chip {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      gap: 0.375rem;
      height: 2.125rem;
      padding: 0 0.6875rem;
      border: 1px solid var(--chip-colour, var(--ev-edge));
      border-radius: 999px;
      background: var(--chip-colour, none);
      color: var(--chip-text, var(--ev-text));
      font-size: 0.78125rem;
      font-weight: 800;
      white-space: nowrap;
      cursor: pointer;
    }
    .chip svg {
      width: 0.9375rem;
      height: 0.9375rem;
      flex-shrink: 0;
    }
    .chip-partner {
      --chip-colour: var(--ev-partner);
      --chip-text: var(--ev-on-partner);
    }
    .chip-invite {
      --chip-colour: var(--chip-invite);
      --chip-text: var(--chip-on-colour);
    }
    .chip-share {
      --chip-colour: var(--chip-share);
      --chip-text: var(--chip-on-colour);
    }
    /* On ("Cerchi qualcuno"): ringed in its own colour, with a glow. */
    .chip-partner[aria-pressed='true'] {
      box-shadow:
        0 0 0 2px var(--ev-surface),
        0 0 0 3.5px var(--chip-colour),
        0 0 16px -2px var(--chip-colour);
    }
    .chip-soon {
      padding-right: 0.5rem;
      border-style: dashed;
      font-weight: 700;
      color: var(--ev-soft);
      cursor: not-allowed;
    }
    /* With the row's sblocco: in one after another, once its flash is over. */
    .chips-in .chip {
      animation: chip-in 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) both;
    }
    .chips-in .chip:nth-child(1) {
      animation-delay: 0.45s;
    }
    .chips-in .chip:nth-child(2) {
      animation-delay: 0.52s;
    }
    .chips-in .chip:nth-child(3) {
      animation-delay: 0.59s;
    }
    .chips-in .chip:nth-child(n + 4) {
      animation-delay: 0.66s;
    }
    @keyframes chip-in {
      0% {
        opacity: 0;
        transform: translateY(12px) scale(0.85);
      }
      100% {
        opacity: 1;
        transform: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .chips-in .chip {
        animation: none;
      }
    }
    .soon {
      padding: 1px 6px;
      border-radius: 6px;
      background: var(--ev-raised);
      font-size: 0.625rem;
      font-weight: 800;
    }
  `,
})
export class GoingChips {
  private readonly toasts = inject(ToastService);

  readonly event = input.required<EventCardDto>();
  /** The row's "Cerco qualcuno", which its flyer shows too. */
  readonly partner = input.required<PartnerMark>();
  /** The row's sblocco is on: the chips come in one after another (not when the list just loads). */
  readonly celebrate = input(false);
  /** "Invita" was tapped: the page opens the night's invite sheet. */
  readonly inviteRequested = output<void>();

  protected readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  protected readonly pageShare = injectPageShare();
  protected readonly rides = ['Offro passaggio', 'Cerco passaggio'];

  /** «Cerco qualcuno» (canvas, «Serate · Cerco qualcuno, spiegato»): on, through the confirmation, every
   * time; off at once. */
  protected readonly confirmOpen = signal(false);
  protected readonly confirmMade = signal(false);

  protected togglePartner(): void {
    if (!this.partner().on()) {
      this.confirmMade.set(true);
      this.confirmOpen.set(true);
      return;
    }
    this.partner().toggle();
    this.toasts.show('Non cerchi più nessuno.');
  }

  protected turnPartnerOn(): void {
    if (this.partner().on()) return;
    this.partner().toggle();
    this.toasts.show('Cerchi qualcuno: ti trova chi va da solo.');
  }

  protected share(): void {
    void this.pageShare.share(this.event().title, `/evento/${this.event().id}`);
  }
}
