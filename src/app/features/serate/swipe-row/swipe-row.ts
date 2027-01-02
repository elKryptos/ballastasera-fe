import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { venueTypeOfNight } from '../../../core/config/event-types';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { HEART_PATH } from '../../../core/config/icons';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { addressTown, formatClock, isLiveAt, isPriceKnown } from '../../../core/utils/event-format';
import { goingWords, injectFacesSeenBy } from '../../../core/utils/going-faces';
import { specialNightBadge } from '../../../core/utils/special-night';
import { LiveBadge } from '../../../shared/live-badge/live-badge';
import { SpecialNightPill } from '../../../shared/special-night-pill/special-night-pill';
import { injectPartnerMark } from '../../../core/utils/partner-mark';
import { reducedMotion } from '../../../core/utils/reduced-motion';
import { EventPinIcon } from '../../../shared/event-filters/pin-icons';
import { EventPrice } from '../../../shared/event-price/event-price';
import { MovingVenuePin } from '../../../shared/moving-venue-pin/moving-venue-pin';
import { FlyerMarks } from '../flyer-marks';
import { injectFreshMarks } from '../fresh-marks';
import { GoBurst, GoBurstKind } from '../go-burst/go-burst';
import { WhoGoes } from '../who-goes';
import { NightCard } from '../night-card/night-card';
import { burstAt, injectRewards } from '../rewards';
import { SpecialSign } from '../special-sign/special-sign';

/** How far the row follows the finger, at most. */
const MAX_PX = 150;
/** Past this, letting go says it: Ci vado to the right, Mi piace to the left. */
const COMMIT_PX = 90;
/** Under this a move is still a tap (or a hold). */
const MOVE_PX = 8;
/** Held still this long: the quick actions. */
const HOLD_MS = 500;
/** How long a row takes to open or close. */
const RESIZE_MS = 320;

/**
 * One night of the Serate tab (Serate v2, docs/serate-v2.md; the Capodanno page's too) you act on with a finger:
 * slide it right for "Ci vado", left for "Mi piace" — what's under it says which, and a short buzz says it's far
 * enough — hold it for the quick actions (it sinks a little meanwhile), or press its own «Ci vado» and ♥. A tap
 * opens it where it is on a phone (NightCard), or picks it for the panel beside the list on a desktop. The marks
 * on its flyer (FlyerMarks) say what's done, and each has its reward (GoBurst: for Ci vado the sblocco, or a
 * congress's Fuochi, a concert's Sul palco). Once gone to it stays warm. A congress or a concert is washed in its
 * pin's colours, its pill where the time is, and its sign moving by it (SpecialSign).
 */
@Component({
  selector: 'app-swipe-row',
  imports: [
    NgTemplateOutlet,
    EventPinIcon,
    EventPrice,
    FlyerMarks,
    GoBurst,
    LiveBadge,
    MovingVenuePin,
    SpecialNightPill,
    SpecialSign,
    NightCard,
    WhoGoes,
  ],
  templateUrl: './swipe-row.html',
  styleUrl: './swipe-row.css',
  // relative: the reward's sparks fly from here, outside the row's clip; while it runs, the
  // whole row over what the page sticks over its rows (Serate's day titles, z-4; Natale's lights, z-5).
  // data-kind and its look (specialNightBadge's style): a congress's or a concert's colours (styles.css,
  // app-swipe-row's), which its card, its reward and its sign all read from here.
  host: {
    class: 'relative block',
    '[class.z-6]': 'bursts().length > 0',
    '[attr.data-kind]': 'special()?.type',
    '[style]': 'special()?.style',
    '[style.--card-r]': "expanded() ? '1.25rem' : '1.125rem'",
  },
})
export class SwipeRow {
  readonly event = input.required<EventCardDto>();
  /** The page's clock. */
  readonly now = input.required<number>();
  readonly going = input(false, { transform: booleanAttribute });
  readonly liked = input(false, { transform: booleanAttribute });
  /** The sbirciata: the page sliding the row by itself, to show what's under it (px; 0 at rest). */
  readonly peek = input(0);
  /** Among the Halloween nights, one named for it: in pumpkin (season-halloween.css). */
  readonly seasonThemed = input(false);
  /** On a phone: open, the night's card in its place (NightCard). */
  readonly expanded = input(false, { transform: booleanAttribute });
  /** Beside the desktop panel: the row whose night the panel shows, raised off its day's veil. */
  readonly picked = input(false, { transform: booleanAttribute });
  /** On a desktop: a wider row, the price over the faces and «Ci vado» on one line. */
  readonly wide = input(false, { transform: booleanAttribute });

  readonly goingToggled = output<void>();
  readonly likeToggled = output<void>();
  readonly actionsOpened = output<void>();
  /** The open card's «Invita amici» and Condividi: the page opens the night's sheet. */
  readonly inviteRequested = output<void>();
  readonly shareRequested = output<void>();
  /** Its faces were tapped: the page opens «Chi ci va». */
  readonly peopleRequested = output<void>();
  /** Tapped, to open it (or close it, or show it in the panel). */
  readonly opened = output<void>();

  private readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  /** «Chi ci va» is the dancer profiles' (dancerProfile), as on a night's page. */
  protected readonly showsPeople = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.dancerProfile);
  /** Which night it is: the same through its counts changing, which make another event of it. */
  private readonly nightId = computed(() => this.event().id);
  /** "Cerco partner", once gone to: on the flyer and in the open card. */
  protected readonly partner = injectPartnerMark(
    this.nightId,
    computed(() => this.socialEnabled && this.going()),
  );

  /** Which of its flyer's marks were just put there, here or in the panel: they leap. */
  protected readonly fresh = injectFreshMarks(this.nightId, this.partner.on);

  /** On now: "dalle 20:30" and the LIVE badge, as the map's list has it. */
  protected readonly live = computed(() => isLiveAt(this.event(), this.now()));
  protected readonly when = computed(() => (this.live() ? 'dalle ' : '') + formatClock(this.event().startAt));
  /** On the first line, after the time. */
  protected readonly town = computed(() => addressTown(this.event().address));
  /** Its venue's logo, beside the name. */
  protected readonly venueType = computed(() => venueTypeOfNight(this.event()));
  /** A price, or nothing in the row (the card says «Prezzo non indicato»). */
  protected readonly hasPrice = computed(() => isPriceKnown(this.event()));
  /** For a screen reader: what the row's tap opens. */
  protected readonly rowLabel = computed(() => {
    const night = this.event();
    return [night.title, this.when(), night.venueName].filter(Boolean).join(', ');
  });
  /** The count beside the faces. */
  protected readonly shortGoing = computed(() => {
    const count = this.event().goingCount;
    return count === 1 && this.going() ? 'Ci vai tu' : `${count} ${goingWords(count)}`;
  });
  /** A congress or a concert: in its pin's colours, its pill for its time ("Congresso · 29 nov – 3
   * dic", "Concerto · 21:30") as in /lista, its sign by it and its own Ci vado reward. */
  protected readonly special = computed(() => specialNightBadge(this.event()));
  protected readonly burstKind = computed((): GoBurstKind => this.special()?.type ?? 'REGULAR');
  /** Who's going, the visitor first once they are: a late one to say Ci vado sees themselves too. */
  protected readonly faces = injectFacesSeenBy(this.event, this.going);

  private readonly drag = signal<number | null>(null);
  /** Down and still: the hold's feedback (it sinks), until it moves or lets go. */
  protected readonly pressing = signal(false);
  private readonly dragging = computed(() => this.drag() !== null);
  protected readonly offset = computed(() => this.drag() ?? this.peek());
  protected readonly goReveal = computed(() => Math.min(1, Math.max(0, this.offset()) / 50));
  protected readonly likeReveal = computed(() => Math.min(1, Math.max(0, -this.offset()) / 50));
  /** What's under the row cut to the gap the card leaves, and its corner's curve: never under the card
   * itself, whose edges (on a layer of its own while it moves) let a line of its colour through on a phone. */
  protected readonly goClip = computed(() => `inset(0 ${underCut(this.offset())} 0 0)`);
  protected readonly likeClip = computed(() => `inset(0 0 0 ${underCut(-this.offset())})`);
  /** Past COMMIT_PX with the finger down: letting go would say it. Only the finger's: the sbirciata slides
   * further than that, to show the whole label, and says nothing. */
  private readonly commitGo = computed(() => (this.drag() ?? 0) >= COMMIT_PX);
  private readonly commitLike = computed(() => (this.drag() ?? 0) <= -COMMIT_PX);
  protected readonly goScale = computed(() => revealScale(Math.max(0, this.offset()), this.commitGo()));
  protected readonly likeScale = computed(() => revealScale(Math.max(0, -this.offset()), this.commitLike()));
  protected readonly goLabel = computed(() => {
    const commit = this.commitGo();
    return this.going() ? (commit ? 'Non ci vado più' : 'Togli') : commit ? 'Ci vado!' : 'Ci vado';
  });
  protected readonly likeLabel = computed(() => {
    const commit = this.commitLike();
    return this.liked() ? (commit ? 'Non mi piace più' : 'Togli') : commit ? 'Mi piace!' : 'Mi piace';
  });
  /** Following the finger: no easing. Held still: sinking slowly. Let go (or the sbirciata): easing back. */
  protected readonly motion = computed(() => {
    if (!this.dragging()) return 'release';
    return Math.abs(this.offset()) > MOVE_PX ? 'follow' : 'hold';
  });

  protected readonly heart = HEART_PATH;
  /** Ci vado's runs with the row brought into view, what follows it in. */
  private readonly rewards = injectRewards({
    kind: this.burstKind,
    going: this.going,
    liked: this.liked,
    partnerShown: this.fresh.partnerShown,
    goStarted: () => {
      buzz([12, 50, 24]);
      this.reveal();
    },
  });
  protected readonly goBurst = this.rewards.go.on;
  protected readonly likeBurst = this.rewards.like.on;
  protected readonly partnerBurst = this.rewards.partner.on;
  /** What GoBurst draws. */
  protected readonly bursts = this.rewards.running;

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  /** The row's clip: what grows or shrinks as it opens or closes. */
  private readonly clip = viewChild<ElementRef<HTMLElement>>('clip');
  /** Its opening or closing under way, stopped where it stands if tapped again. */
  private resizing: Animation | null = null;
  private start: { x: number; buzzed: boolean } | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  /** A drag or a hold just ended on the card: the click that follows, if the browser sends one
   * (a phone often doesn't), isn't a tap. Forgotten on the next press, so it can't eat that tap. */
  private swallowClick = false;

  constructor() {
    // Opened or closed (or another one opened, above it), the reward is over: it never runs on, nor
    // starts again, in the card or the row taking its place. Opened, the whole card is brought into view.
    let wasExpanded = false;
    effect(() => {
      const expanded = this.expanded();
      untracked(() => {
        if (expanded === wasExpanded) return;
        wasExpanded = expanded;
        this.rewards.end();
        if (expanded) this.fresh.clear();
        else this.fresh.replay();
        this.resize(expanded);
      });
    });
    // The click a slide or a hold ends with (a phone sends one after a hold) is stopped on its way down,
    // in the capture phase, before anything in the row hears it: the night's link, the faces, a button.
    const swallow = (event: MouseEvent) => {
      if (!this.swallowClick) return;
      this.swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    };
    this.host.addEventListener('click', swallow, { capture: true });
    inject(DestroyRef).onDestroy(() => {
      this.host.removeEventListener('click', swallow, { capture: true });
      clearTimeout(this.holdTimer);
    });
  }

  protected down(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // A new press anywhere on the row: the click a slide or a hold ended with never came, so this one's
    // let through: a tap on Condividi right after sliding to Ci vado was swallowed, as if it were off while
    // the reward ran.
    this.swallowClick = false;
    this.start = { x: event.clientX, buzzed: false };
    this.drag.set(0);
    this.pressing.set(true);
    clearTimeout(this.holdTimer);
    // Held: the quick actions open now, the finger still down (Sheet waits for its lift before a tap
    // outside may close them). What's left of the press is theirs: no slide, and its click is swallowed.
    this.holdTimer = setTimeout(() => {
      if (this.start === null || Math.abs(this.drag() ?? 0) > MOVE_PX) return;
      this.start = null;
      this.drag.set(null);
      this.pressing.set(false);
      this.swallowClick = true;
      buzz(15);
      this.actionsOpened.emit();
    }, HOLD_MS);
  }

  protected move(event: PointerEvent): void {
    if (this.start === null) return;
    const dx = Math.max(-MAX_PX, Math.min(MAX_PX, event.clientX - this.start.x));
    if (Math.abs(dx) > MOVE_PX) {
      clearTimeout(this.holdTimer);
      this.pressing.set(false);
      // A finger keeps its events on the row it started on; a mouse is made to, or leaving the row
      // mid-drag would leave it hanging. Only once it drags: captured from the press, a plain
      // click would land on the card instead of the night's link, and open nothing.
      const card = event.currentTarget as Element;
      if (event.pointerType === 'mouse' && !card.hasPointerCapture(event.pointerId)) card.setPointerCapture(event.pointerId);
    }
    if (Math.abs(dx) >= COMMIT_PX && !this.start.buzzed) {
      this.start.buzzed = true;
      buzz(8);
    } else if (Math.abs(dx) < COMMIT_PX) {
      this.start.buzzed = false;
    }
    this.drag.set(dx);
  }

  protected up(): void {
    clearTimeout(this.holdTimer);
    this.pressing.set(false);
    if (this.start === null) return;
    const dx = this.drag() ?? 0;
    this.start = null;
    this.drag.set(null);
    if (Math.abs(dx) > MOVE_PX) this.swallowClick = true;
    if (dx >= COMMIT_PX) this.toggleGoing();
    else if (dx <= -COMMIT_PX) this.toggleLike();
  }

  /** The browser took the gesture (a vertical scroll): the row goes back, nothing said. */
  protected cancel(): void {
    clearTimeout(this.holdTimer);
    this.pressing.set(false);
    this.start = null;
    this.drag.set(null);
  }

  /** The faces' zone: «Chi ci va». A click ending a slide or a hold never gets here (see the constructor). */
  protected openPeople(): void {
    this.peopleRequested.emit();
  }

  protected toggleGoing(from: Element | null = null): void {
    this.rewards.go.ask(this.aim(from, 'bottom'));
    this.goingToggled.emit();
  }

  protected toggleLike(from: Element | null = null): void {
    this.rewards.like.ask(this.aim(from, 'top'));
    this.likeToggled.emit();
  }

  /** «Cerco partner» turned on in the open card: its reward comes with its mark, once its sheet is gone. */
  protected cheerPartner(from: Element): void {
    this.rewards.partner.ask(this.aim(from, 'bottom'));
  }

  /** The row's tap (on the night's link, which a Ctrl/⌘ click or a middle one still opens in another
   * tab). A click ending a slide or a hold never gets here (see the constructor). */
  protected openTap(event: MouseEvent): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    this.opened.emit();
  }

  /** The reward out of what was pressed; from a slide, out of its mark on the flyer: the ✓ at the bottom, the
   * ♥ at the top. Else out of the ✓ (null, GoBurst's own). */
  private aim(from: Element | null, corner: 'top' | 'bottom') {
    const card = this.host.querySelector('article');
    return from ? burstAt(card, from) : burstAt(card, this.host.querySelector('[data-flyer]'), corner);
  }

  /** Once what follows Ci vado is in (the next render), or it's open, the whole row in view: the last one above
   * the phones' bottom bar would open them under it. Nothing moves when it's in view already ('nearest');
   * its scroll margins (swipe-row.css) keep it clear of what's stuck at the top and floats at the bottom.
   * Taller than the room between them (an open card on a small phone), its top comes first. Measured by
   * its layout, not its box: the reward's slam shrinks it for a moment. */
  private reveal(): void {
    afterNextRender(() => this.revealNow(), { injector: this.injector });
  }

  private revealNow(): void {
    let block: ScrollLogicalPosition = 'nearest';
    if (typeof getComputedStyle === 'function') {
      const margins = getComputedStyle(this.host);
      const room = window.innerHeight - parseFloat(margins.scrollMarginTop) - parseFloat(margins.scrollMarginBottom);
      if (this.host.offsetHeight > room) block = 'start';
    }
    this.host.scrollIntoView?.({ block, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  /** Opened or closed: from the height it had to the one it has now, its new content fading in and the
   * rows under it following; opened, brought into view once there. Measured here, before the view changes
   * (an effect runs before its component's template is refreshed), from where it stood if it was still on
   * its way. "Riduci movimento", or nothing laid out yet: at once. */
  private resize(expanded: boolean): void {
    const clip = this.clip()?.nativeElement;
    const from = clip && !reducedMotion() && typeof clip.animate === 'function' ? clip.getBoundingClientRect().height : 0;
    this.resizing?.cancel();
    this.resizing = null;
    afterNextRender(
      () => {
        const to = clip?.getBoundingClientRect().height ?? 0;
        if (!clip || !from || !to || Math.abs(to - from) < 2) {
          if (expanded) this.revealNow();
          return;
        }
        const anim = clip.animate([{ height: `${from}px` }, { height: `${to}px` }], {
          duration: RESIZE_MS,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        });
        this.resizing = anim;
        clip
          .querySelector(':scope > article > app-night-card, :scope > article > div')
          ?.animate([{ opacity: 0, transform: `translateY(${expanded ? -6 : 4}px)` }, { opacity: 1, transform: 'none' }], {
            duration: RESIZE_MS - 60,
            delay: 60,
            easing: 'ease-out',
            fill: 'backwards',
          });
        anim.finished.then(
          () => {
            if (this.resizing === anim) this.resizing = null;
            if (expanded) this.revealNow();
          },
          () => undefined,
        );
      },
      { injector: this.injector },
    );
  }
}

/** How much of what's under the row is cut off, from the side the card is on: all but the gap it has slid
 * off by and its corner's curve. */
function underCut(gap: number): string {
  return `calc(100% - ${Math.max(0, gap)}px - var(--card-r) - 1px)`;
}

/** The icon under the row: growing with the slide, and bigger still once letting go would say it. */
function revealScale(px: number, commit: boolean): number {
  return commit ? 1.25 : 0.7 + 0.3 * Math.min(1, px / COMMIT_PX);
}

/** A short buzz where the phone has one (Android): the threshold passed, the hold taken, the sblocco's
 * three beats. */
function buzz(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern);
}
