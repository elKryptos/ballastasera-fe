import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, output, untracked } from '@angular/core';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { injectPartnerMark } from '../../../core/utils/partner-mark';
import { specialNightBadge } from '../../../core/utils/special-night';
import { reducedMotion } from '../../../core/utils/reduced-motion';
import { injectFreshMarks } from '../fresh-marks';
import { GoBurst, GoBurstKind } from '../go-burst/go-burst';
import { NightCard } from '../night-card/night-card';
import { burstAt, injectRewards } from '../rewards';

/**
 * The night picked in the list, beside it on a desktop (Serate v2, docs/serate-v2.md, phase 4): its card
 * (NightCard) as tall as the screen, warm once gone to. Saying Ci vado, Mi piace or
 * «Cerco partner» here, its reward comes out of the button, here and nowhere else; another night picked
 * meanwhile ends it, and coming back doesn't play it again.
 */
@Component({
  selector: 'app-night-panel',
  imports: [GoBurst, NightCard],
  template: `
    @let night = event();
    <article class="relative flex min-h-0 flex-col rounded-(--card-r) border p-4 shadow-(--ev-shadow)"
      [class]="going() ? 'border-(--ev-go-edge)' : 'border-(--ev-edge)'"
      [style.background]="going() ? 'var(--go-wash) border-box' : 'var(--ev-surface)'">
      @for (burst of rewards.running(); track burst.kind) {
      <app-go-burst part="back" [kind]="burst.kind" [at]="burst.at" />
      }
      <app-night-card class="relative" mode="panel" [event]="night" [now]="now()" [going]="going()"
        [liked]="liked()" [partner]="partner" [fresh]="fresh" [celebrate]="rewards.go.on()" [moves]="moves()"
        [likePop]="rewards.like.on()" [partnerPop]="rewards.partner.on()"
        (goingToggled)="toggleGoing($event)" (likeToggled)="toggleLike($event)" (partnerTurnedOn)="cheerPartner($event)" (peopleRequested)="peopleRequested.emit()"
        (inviteRequested)="inviteRequested.emit()" (shareRequested)="shareRequested.emit()" />
      @if (rewards.go.on()) {
      <app-go-burst part="front" [kind]="kind()" />
      }
    </article>
    @for (burst of rewards.running(); track burst.kind) {
    <app-go-burst part="out" [kind]="burst.kind" [at]="burst.at" />
    }
  `,
  // Its reward's colours and a special night's are app-night-panel's in styles.css, as a row's.
  host: {
    class: 'relative flex min-h-0 flex-col',
    '[class.z-6]': 'rewards.running().length > 0',
    '[attr.data-kind]': 'special()?.type',
    '[style]': 'special()?.style',
    '[style.--card-r]': "'1.5rem'",
  },
})
export class NightPanel {
  readonly event = input.required<EventCardDto>();
  readonly now = input.required<number>();
  readonly going = input(false);
  readonly liked = input(false);
  /** Its Ci vado was just said or taken back, here or in its row (NightCard.moves). */
  readonly moves = input(false);

  readonly goingToggled = output<void>();
  readonly likeToggled = output<void>();
  readonly peopleRequested = output<void>();
  readonly inviteRequested = output<void>();
  readonly shareRequested = output<void>();

  private readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  /** Which night it is: the same through its counts changing, which make another event of it. */
  private readonly nightId = computed(() => this.event().id);
  protected readonly partner = injectPartnerMark(
    this.nightId,
    computed(() => this.socialEnabled && this.going()),
  );
  protected readonly fresh = injectFreshMarks(this.nightId, this.partner.on);
  protected readonly special = computed(() => specialNightBadge(this.event()));
  protected readonly kind = computed((): GoBurstKind => this.special()?.type ?? 'REGULAR');
  protected readonly rewards = injectRewards({
    kind: this.kind,
    going: this.going,
    liked: this.liked,
    partnerShown: this.fresh.partnerShown,
  });

  constructor() {
    // Another night picked: whatever this one was celebrating is over, and isn't played again on coming back.
    // The new one comes in rather than at once: its card fades up in place ("Riduci movimento": at once).
    const injector = inject(Injector);
    let shown: string | null = null;
    effect(() => {
      const id = this.nightId();
      untracked(() => {
        this.rewards.end();
        this.fresh.clear();
        const changed = shown !== null && shown !== id;
        shown = id;
        if (!changed || reducedMotion()) return;
        afterNextRender(
          () =>
            this.host.querySelector('app-night-card')?.animate?.(
              [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
              { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
            ),
          { injector },
        );
      });
    });
  }

  protected toggleGoing(from: Element): void {
    this.rewards.go.ask(this.aim(from));
    this.goingToggled.emit();
  }

  protected toggleLike(from: Element): void {
    this.rewards.like.ask(this.aim(from));
    this.likeToggled.emit();
  }

  /** «Cerco partner» turned on: its reward comes with its mark, once its sheet is gone. */
  protected cheerPartner(from: Element): void {
    this.rewards.partner.ask(this.aim(from));
  }

  private aim(from: Element) {
    return burstAt(this.host.querySelector('article'), from);
  }
}
