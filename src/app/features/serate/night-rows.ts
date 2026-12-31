import { DestroyRef, ElementRef, Injectable, Signal, effect, inject, signal } from '@angular/core';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { EventCardDto } from '../../core/models/event.model';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { EventsService } from '../../core/services/events.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { ToastService } from '../../core/services/toast.service';
import { friendsWho } from '../../core/utils/profile-view';
import { reopenAttendees } from '../../shared/attendees-sheet/attendees-sheet';
import { NightSignIn, resumePendingNight } from './pending-night';
import { SwipeCoach } from './swipe-coach';

/** Names in the "Ci vanno anche…" toast, before "e altri N". */
const TOAST_FRIENDS = 2;
/** How long the page moves for a Ci vado just said: longer than what opens last, the panel's
 * .after-open (night-card.css: 870 ms with its delay), which would be cut short. */
const TOGGLED_MS = 1200;
/** From this width of the page (@5xl), the list and the night picked beside it. */
const WIDE_PX = 1024;

/** One of a page's sheets about a night: whose, and whether it's open. Its night stays once it closes, for
 * its closing slide. */
export class NightSheet {
  readonly night = signal<EventCardDto | null>(null);
  readonly open = signal(false);

  show(night: EventCardDto): void {
    this.night.set(night);
    this.open.set(true);
  }
}

/**
 * What a page of Serate rows does with them (SwipeRow, NightPanel), whatever nights it lists: /serate and
 * /capodanno-latino-milano. Which row is open or picked for the panel, Ci vado and Mi piace (signed out, the
 * sign-in instead) and the sheets they open (NightSheets draws them). Provided by the page, with SwipeCoach.
 */
@Injectable()
export class NightRows {
  private readonly engagement = inject(EventEngagementService);
  private readonly events = inject(EventsService);
  private readonly toasts = inject(ToastService);
  private readonly coach = inject(SwipeCoach);
  private readonly flags = inject(FeatureFlagService);
  private readonly socialEnabled = this.flags.isEnabled(FEATURE_FLAGS.social);
  /** «Chi ci va» is the dancer profiles' (dancerProfile), as on a night's page. */
  readonly showsPeople = this.flags.isEnabled(FEATURE_FLAGS.dancerProfile);

  readonly signIn = new NightSignIn();
  /** The quick actions of a row held down; «Invita»; «Chi ci va» (the row's faces, the card, or the quick
   * actions); «Condividi». */
  readonly actions = new NightSheet();
  readonly invite = new NightSheet();
  readonly people = new NightSheet();
  readonly share = new NightSheet();

  /** The list and the panel side by side (the page at least WIDE_PX wide), else rows that open. */
  readonly wide = signal(false);
  /** A phone's row open (one at a time; none on the way in, as the user asked), and the night picked for a
   * desktop's panel (null: the first). */
  readonly openId = signal<string | null>(null);
  private readonly pickedId = signal<string | null>(null);

  /** The night whose Ci vado was just said or taken back, for as long as the page moves for it (/serate's
   * «Ci vai» on a desktop and what follows Ci vado in the panel). Loaded with the page, they're just there. */
  readonly toggled = signal<string | null>(null);
  private toggledTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.toggledTimer));
  }

  isGoing(night: EventCardDto): boolean {
    return this.engagement.isGoing(night.id);
  }

  isLiked(night: EventCardDto): boolean {
    return this.engagement.isLiked(night.id);
  }

  /** The panel's night, of those listed: the one picked, while it's there; else the first. */
  picked(nights: readonly EventCardDto[]): EventCardDto | null {
    const id = this.pickedId();
    return nights.find((night) => night.id === id) ?? nights[0] ?? null;
  }

  /** A row tapped: a desktop's into the panel; a phone's open, or closed if it was (the row brings itself
   * into view, SwipeRow). */
  tap(night: EventCardDto): void {
    if (this.wide()) this.pick(night);
    else this.openId.update((id) => (id === night.id ? null : night.id));
  }

  pick(night: EventCardDto): void {
    this.pickedId.set(night.id);
  }

  /** Ci vado, or no longer: signed out, the sign-in instead. Saying it, the row's own reward says it
   * (SwipeRow, GoBurst), and its button's pressed state to a screen reader: a toast only for what the
   * reward can't, the friends going too. */
  toggleGoing(night: EventCardDto): void {
    this.coach.done();
    if (!this.engagement.toggleGoing(night.id)) {
      this.signIn.askFor({ kind: 'going', eventId: night.id, title: night.title });
      return;
    }
    this.toggled.set(night.id);
    clearTimeout(this.toggledTimer);
    this.toggledTimer = setTimeout(() => this.toggled.set(null), TOGGLED_MS);
    if (!this.socialEnabled || !this.isGoing(night)) return;
    this.events.getFriendsGoing(night.id).subscribe({
      next: (friends) => {
        if (friends.length) this.toasts.show(`Ci vanno anche ${friendsWho(friends, TOAST_FRIENDS)}.`);
      },
      // Nothing to add then: the reward has said it.
      error: () => undefined,
    });
  }

  toggleLike(night: EventCardDto): void {
    this.coach.done();
    if (!this.engagement.toggleLike(night.id)) this.signIn.askFor({ kind: 'like', eventId: night.id, title: night.title });
  }

  hold(night: EventCardDto): void {
    this.coach.done();
    this.actions.show(night);
  }

  /** Back on the page, what was left halfway: «Chi ci va» again if someone's page was opened from it, once its
   * night is among `nights`; and the Ci vado or Mi piace that asked to sign in, done now. Call from the page's
   * constructor. */
  pickUp(nights: Signal<readonly EventCardDto[]>): void {
    if (this.showsPeople) {
      reopenAttendees(
        (id) => nights().find((night) => night.id === id),
        (night) => this.people.show(night),
      );
    }
    resumePendingNight();
  }

  /** Keeps `wide` to the page's width as its container query (@5xl) sees it, read from the live layout. Watched
   * on <main> as it is now (the dev server's hot reload can rebuild it), and on each resize of the window; while
   * it isn't laid out yet (0 wide), measured again on the next frames. Call from the page's constructor. */
  watchWidth(main: Signal<ElementRef<HTMLElement>>): void {
    effect((onCleanup) => {
      const element = main().nativeElement;
      if (typeof ResizeObserver !== 'function') return;
      let tries = 0;
      let measuring = 0;
      const measure = () => {
        measuring = 0;
        const style = getComputedStyle(element);
        const width = element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        if (width > 0) this.wide.set(width >= WIDE_PX);
        else if (tries++ < 120) measuring = requestAnimationFrame(measure);
      };
      const remeasure = () => {
        tries = 0;
        cancelAnimationFrame(measuring);
        measure();
      };
      const resize = new ResizeObserver(remeasure);
      resize.observe(element);
      window.addEventListener('resize', remeasure, { passive: true });
      onCleanup(() => {
        resize.disconnect();
        cancelAnimationFrame(measuring);
        window.removeEventListener('resize', remeasure);
      });
    });
  }
}
