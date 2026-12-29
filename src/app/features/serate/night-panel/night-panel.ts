import { Component, DestroyRef, ElementRef, Injector, WritableSignal, afterNextRender, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { injectPartnerMark } from '../../../core/utils/partner-mark';
import { specialNightBadge } from '../../../core/utils/special-night';
import { reducedMotion } from '../../../core/utils/reduced-motion';
import { GoBurst, GoBurstKind } from '../go-burst/go-burst';
import { NightCard } from '../night-card/night-card';

/** The reward's run (as a row's, SwipeRow), then it goes. */
const GO_BURST_MS = 1800;
const LIKE_POP_MS = 900;

/**
 * The night picked in the list, beside it on a desktop (Serate v2, docs/serate-v2.md, phase 4): its card
 * (NightCard) as tall as the screen, warm once gone to. Saying Ci vado here, the reward comes out of the
 * button, here and nowhere else; another night picked meanwhile ends it, and coming back doesn't play it
 * again.
 */
@Component({
  selector: 'app-night-panel',
  imports: [GoBurst, NightCard],
  template: `
    @let night = event();
    <article class="relative flex min-h-0 flex-col rounded-(--card-r) border p-4 shadow-(--ev-shadow)"
      [class]="going() ? 'border-(--ev-go-edge)' : 'border-(--ev-edge)'"
      [style.background]="going() ? 'var(--go-wash) border-box' : 'var(--ev-surface)'">
      @if (goBurst()) {
      <app-go-burst part="back" [kind]="kind()" />
      }
      <app-night-card class="relative" mode="panel" [event]="night" [now]="now()" [going]="going()"
        [liked]="liked()" [partner]="partner" [celebrate]="goBurst()" [moves]="moves()" [likePop]="likePop()"
        (goingToggled)="toggleGoing($event)" (likeToggled)="toggleLike()" (peopleRequested)="peopleRequested.emit()"
        (inviteRequested)="inviteRequested.emit()" />
      @if (goBurst()) {
      <app-go-burst part="front" [kind]="kind()" />
      }
    </article>
    @if (goBurst()) {
    <app-go-burst part="out" [kind]="kind()" [signs]="false" />
    }
  `,
  // Its reward's colours and a special night's are app-night-panel's in styles.css, as a row's.
  host: {
    class: 'relative flex min-h-0 flex-col',
    '[class.z-6]': 'goBurst()',
    '[attr.data-kind]': 'special()?.type',
    '[style]': 'special()?.style',
    '[style.--card-r]': "'1.5rem'",
    '[style.--burst-x]': 'burstAt()?.x',
    '[style.--burst-y]': 'burstAt()?.y',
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

  private readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  /** Which night it is: the same through its counts changing, which make another event of it. */
  private readonly nightId = computed(() => this.event().id);
  protected readonly partner = injectPartnerMark(
    this.nightId,
    computed(() => this.socialEnabled && this.going()),
  );
  protected readonly special = computed(() => specialNightBadge(this.event()));
  protected readonly kind = computed((): GoBurstKind => this.special()?.type ?? 'REGULAR');
  protected readonly goBurst = signal(false);
  protected readonly likePop = signal(false);
  protected readonly burstAt = signal<{ x: string; y: string } | null>(null);

  private wantGoBurst = false;
  private wantLikePop = false;
  private readonly timers = new Map<WritableSignal<boolean>, ReturnType<typeof setTimeout>>();

  constructor() {
    effect(() => {
      const going = this.going();
      untracked(() => {
        if (going && this.wantGoBurst) this.run(this.goBurst, GO_BURST_MS);
        else if (!going) this.end(this.goBurst);
        this.wantGoBurst = false;
      });
    });
    effect(() => {
      const liked = this.liked();
      untracked(() => {
        if (liked && this.wantLikePop) this.run(this.likePop, LIKE_POP_MS);
        else if (!liked) this.end(this.likePop);
        this.wantLikePop = false;
      });
    });
    // Another night picked: whatever this one was celebrating is over, and isn't played again on coming back.
    // The new one comes in rather than at once: its card fades up in place ("Riduci movimento": at once).
    const injector = inject(Injector);
    let shown: string | null = null;
    effect(() => {
      const id = this.nightId();
      untracked(() => {
        this.end(this.goBurst);
        this.end(this.likePop);
        this.wantGoBurst = this.wantLikePop = false;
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
    inject(DestroyRef).onDestroy(() => this.timers.forEach((timer) => clearTimeout(timer)));
  }

  protected toggleGoing(from: Element): void {
    this.wantGoBurst = !this.going();
    const card = this.host.querySelector('article');
    if (card) {
      const box = card.getBoundingClientRect();
      const at = from.getBoundingClientRect();
      this.burstAt.set({
        x: `${Math.round(at.left + at.width / 2 - box.left)}px`,
        y: `${Math.round(at.top + at.height / 2 - box.top)}px`,
      });
    }
    this.goingToggled.emit();
  }

  protected toggleLike(): void {
    this.wantLikePop = !this.liked();
    this.likeToggled.emit();
  }

  private run(on: WritableSignal<boolean>, ms: number): void {
    on.set(true);
    clearTimeout(this.timers.get(on));
    this.timers.set(on, setTimeout(() => on.set(false), ms));
  }

  private end(on: WritableSignal<boolean>): void {
    clearTimeout(this.timers.get(on));
    on.set(false);
  }
}
