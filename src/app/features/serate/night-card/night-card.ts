import { NgTemplateOutlet } from '@angular/common';
import { AnimationCallbackEvent, Component, ElementRef, computed, inject, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { danceStyleNameColor } from '../../../core/config/dance-styles';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { DIRECTIONS_PATH, HEART_PATH } from '../../../core/config/icons';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { addressShort, formatClock, formatPrice, googleMapsUrl, isLiveAt, isPriceKnown, priceColor } from '../../../core/utils/event-format';
import { goingWords, injectFacesSeenBy } from '../../../core/utils/going-faces';
import { PartnerMark } from '../../../core/utils/partner-mark';
import { specialNightBadge } from '../../../core/utils/special-night';
import { EventPinIcon } from '../../../shared/event-filters/pin-icons';
import { LiveBadge } from '../../../shared/live-badge/live-badge';
import { SpecialNightPill } from '../../../shared/special-night-pill/special-night-pill';
import { SubmitterCredit } from '../../../shared/submitter-credit/submitter-credit';
import { FlyerMarks } from '../flyer-marks';
import { foldAway } from '../fold-away';
import { FreshMarks } from '../fresh-marks';
import { PartnerConfirm } from '../partner-confirm/partner-confirm';
import { injectPartnerToggle } from '../partner-toggle';
import { WhoGoes } from '../who-goes';

/**
 * A Serate night opened (Serate v2, canvas «Serate v2 — propuesta UX/UI», A): in its row on a phone, in
 * the panel beside the list on a desktop. The big flyer, when and where, the price and the styles, who's
 * going (a tap: «Chi ci va»), «Ci vado» with ♥ and Condividi beside it, and once gone to Cerco partner
 * and Invita, with the rides still to come. Then the thanks to who brought it here (D17) and, at its
 * foot, «Portami lì» (Google Maps, the way there) and «Apri la serata». Its owner keeps the state and the
 * reward: this only says what was pressed, and where (the button), for the reward to come out of it.
 */
@Component({
  selector: 'app-night-card',
  imports: [FlyerMarks, NgTemplateOutlet, RouterLink, EventPinIcon, LiveBadge, PartnerConfirm, SpecialNightPill, SubmitterCredit, WhoGoes],
  templateUrl: './night-card.html',
  styleUrl: './night-card.css',
  // In the panel, a column that lets its flyer shrink to the height left (and no more than its own).
  host: {
    '[class.block]': "mode() === 'row'",
    '[class.flex]': "mode() === 'panel'",
    '[class.flex-col]': "mode() === 'panel'",
    '[class.min-h-0]': "mode() === 'panel'",
  },
})
export class NightCard {
  readonly event = input.required<EventCardDto>();
  /** The page's clock. */
  readonly now = input.required<number>();
  readonly going = input(false);
  readonly liked = input(false);
  /** The night's «Cerco partner», which its row's flyer shows too. */
  readonly partner = input.required<PartnerMark>();
  /** In its row (its head closes it again) or in the desktop panel (the flyer fills the height left). */
  readonly mode = input<'row' | 'panel'>('row');
  /** Which of its flyer's marks were just put there, here or in its row: they leap. */
  readonly fresh = input.required<FreshMarks>();
  /** Ci vado just said here: the button jumps, a «+1» on who's going and, in a row, what follows
   * comes in. Not on every opening. */
  readonly celebrate = input(false);
  /** In the panel: its Ci vado was just said, or taken back, here or in its row. What follows opens
   * (after the reward) and closes, the flyer giving way with it; on picking another night it's just there. */
  readonly moves = input(false);
  /** Mi piace just said here: its button jumps. */
  readonly likePop = input(false);
  /** «Cerco partner» just turned on here: the same. */
  readonly partnerPop = input(false);

  /** Ci vado pressed: the button, for the reward to come out of it. */
  readonly goingToggled = output<Element>();
  /** ♥ pressed: the button, as above. */
  readonly likeToggled = output<Element>();
  /** «Cerco partner» turned on, its sheet still closing: its button, as above. */
  readonly partnerTurnedOn = output<Element>();
  readonly peopleRequested = output<void>();
  readonly inviteRequested = output<void>();
  /** Condividi: the page opens the night's card for the stories (NightShare). */
  readonly shareRequested = output<void>();
  /** Its head tapped, in a row: close it. */
  readonly collapsed = output<void>();

  protected readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  /** «Chi ci va» is the dancer profiles' (dancerProfile), as on a night's page. */
  protected readonly showsPeople = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.dancerProfile);
  protected readonly faces = injectFacesSeenBy(this.event, this.going);

  protected readonly live = computed(() => isLiveAt(this.event(), this.now()));
  protected readonly time = computed(() => formatClock(this.event().startAt));
  protected readonly special = computed(() => specialNightBadge(this.event()));
  protected readonly address = computed(() => addressShort(this.event().address));
  /** «Prezzo non indicato» here, where there's room to say it (the row says nothing then). */
  protected readonly price = computed(() => formatPrice(this.event()));
  /** A price in its gold (free in its green). «Prezzo non indicato» in that gold dimmed towards the grey:
   * the price's place, told apart from the address's grey, without the title's white (the user, 21/12) nor
   * passing for a price. */
  protected readonly priceKnown = computed(() => isPriceKnown(this.event()));
  protected readonly priceInk = computed(() =>
    this.priceKnown() ? priceColor(this.event()) : 'color-mix(in srgb, var(--ev-price) 55%, var(--ev-soft))',
  );
  /** The styles as capsules, each in its colour (tint and ink, as in the form's «Stili»). */
  protected readonly styles = computed(() =>
    this.event().danceStyles.map((name) => {
      const color = danceStyleNameColor(name);
      return { name, color, tint: `color-mix(in srgb, ${color} 16%, transparent)` };
    }),
  );
  protected readonly mapsUrl = computed(() => googleMapsUrl(this.event().address));
  protected readonly count = computed(() => this.event().goingCount);
  /** Who's going, in words: the names aren't in the list (one request a night), so how many. */
  protected readonly who = computed(() => {
    const count = this.count();
    if (!count) return 'Ancora nessuno: inizia tu, gli altri ti seguono.';
    if (this.going()) {
      const others = count - 1;
      if (!others) return 'Per ora ci vai tu. Invita qualcuno!';
      return others === 1 ? 'Ci vai tu e un’altra persona' : `Ci vai tu e altri ${others}`;
    }
    return `${count} ${goingWords(count)}`;
  });
  /** The same in the open row's column, beside the flyer: shorter, so it doesn't run on. */
  protected readonly whoShort = computed(() => {
    const count = this.count();
    if (!count) return 'Ancora nessuno: inizia tu!';
    if (this.going() && count === 1) return 'Per ora ci vai tu';
    return this.who();
  });
  protected readonly peopleOpens = computed(() => this.showsPeople && this.count() > 0);
  protected readonly heart = HEART_PATH;
  protected readonly directions = DIRECTIONS_PATH;
  protected readonly rides = ['Offro passaggio', 'Cerco passaggio'];

  protected readonly partnerToggle = injectPartnerToggle(this.partner);
  private readonly partnerButton = viewChild<ElementRef<HTMLElement>>('partnerButton');

  protected turnPartnerOn(): void {
    const button = this.partnerButton()?.nativeElement;
    if (this.partnerToggle.turnOn() && button) this.partnerTurnedOn.emit(button);
  }

  /** Ci vado taken back in the panel: what followed it closes, and the flyer grows back. */
  protected closeAfters(event: AnimationCallbackEvent): void {
    foldAway(event, this.moves(), [{ height: '0', paddingTop: '0', opacity: 0 }]);
  }
}
