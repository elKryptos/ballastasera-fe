import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  WritableSignal,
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
import { RouterLink } from '@angular/router';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { PARTY_GOLD } from '../../../core/config/map-pins';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { addressTown, formatClock, isLiveAt, isPriceKnown, nightPlace } from '../../../core/utils/event-format';
import { goingWords, injectFacesSeenBy } from '../../../core/utils/going-faces';
import { specialNightBadge } from '../../../core/utils/special-night';
import { LiveBadge } from '../../../shared/live-badge/live-badge';
import { SpecialNightPill } from '../../../shared/special-night-pill/special-night-pill';
import { injectPartnerMark } from '../../../core/utils/partner-mark';
import { EventPinIcon } from '../../../shared/event-filters/pin-icons';
import { EventPrice } from '../../../shared/event-price/event-price';
import { GoingFaces } from '../../../shared/going-faces/going-faces';
import { GoBurst, GoBurstKind } from '../go-burst/go-burst';
import { GoingChips } from '../going-chips/going-chips';
import { NightCard } from '../night-card/night-card';
import { SpecialSign } from '../special-sign/special-sign';
import { CommunityMark } from '../../../shared/community-mark/community-mark';

/** How far the row follows the finger, at most. */
const MAX_PX = 150;
/** Past this, letting go says it: Ci vado to the right, Mi piace to the left. */
const COMMIT_PX = 90;
/** Under this a move is still a tap (or a hold). */
const MOVE_PX = 8;
/** Held still this long: the quick actions. */
const HOLD_MS = 500;
/** Each reward's run (swipe-row.css), then it goes: Mi piace's burst, Ci vado's sblocco. */
const LIKE_BURST_MS = 900;
const GO_BURST_MS = 1800;
/** v2: how long a row takes to open or close. */
const RESIZE_MS = 320;

/** Mi piace: the heart's eight sparks all round it, gold and pink in turn. */
const SPARKS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i * Math.PI) / 4 - Math.PI / 2;
  return {
    dx: `${Math.round(Math.cos(angle) * 22)}px`,
    dy: `${Math.round(Math.sin(angle) * 22)}px`,
    color: i % 2 ? 'var(--ev-like)' : PARTY_GOLD,
  };
});

/**
 * One night of the Serate tab you act on with a finger (canvas "Menu rivisto", the Prova): slide it
 * right for "Ci vado", left for "Mi piace" — what's under it says which, and a short buzz says it's
 * far enough — hold it for the quick actions (it sinks a little meanwhile), tap it to open the night.
 * The ✓ and ♥ with their counts on its right say there's something to do; the marks on its flyer,
 * what's done: a heart's burst for Mi piace, and for Ci vado its reward (GoBurst: the sblocco, or a
 * congress's Fuochi, a concert's Sul palco). Once gone to it stays warm (its wash, its ring, its ✓)
 * with its chips at its foot (GoingChips), "Cerco qualcuno" marked on the flyer too. A congress or a
 * concert stands out at rest as well: washed in its pin's colours, ringed in its own (a congress's
 * festival ones), its pill where the time is, and its sign moving by it (SpecialSign). Screen readers
 * and keyboards get the same three actions as buttons.
 */
@Component({
  selector: 'app-swipe-row',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    EventPinIcon,
    EventPrice,
    GoBurst,
    GoingChips,
    GoingFaces,
    LiveBadge,
    SpecialNightPill,
    SpecialSign,
    CommunityMark,
    NightCard,
  ],
  templateUrl: './swipe-row.html',
  styleUrl: './swipe-row.css',
  // relative: the reward's sparks and «CI VAI!» fly from here, outside the row's clip; while it runs, the
  // whole row over what the page sticks over its rows (Serate's day titles, z-4; Natale's lights, z-5).
  // data-kind and its look (specialNightBadge's style): a congress's or a concert's colours (styles.css,
  // app-swipe-row's), which its card, its reward and its sign all read from here.
  host: {
    class: 'relative block',
    '[class.z-6]': 'goBurst()',
    '[attr.data-kind]': 'special()?.type',
    '[style]': 'special()?.style',
    // Serate v2: its own radius, and where the reward comes out of (the button pressed, or the ✓).
    '[style.--card-r]': "expandable() ? (expanded() ? '1.25rem' : '1.125rem') : null",
    '[style.--burst-x]': 'burstAt()?.x',
    '[style.--burst-y]': 'burstAt()?.y',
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
  /** Serate v2 (docs/serate-v2.md): the row with its own «Ci vado» and ♥, that opens where it is instead
   * of leading to the night's page. Off: the list's row as it was (Capodanno). */
  readonly expandable = input(false, { transform: booleanAttribute });
  /** v2, on a phone: open, the night's card in its place (NightCard). */
  readonly expanded = input(false, { transform: booleanAttribute });
  /** v2, beside the desktop panel: the row whose night the panel shows, raised off its day's veil. */
  readonly picked = input(false, { transform: booleanAttribute });
  /** v2 on a desktop: a wider row, the price over the faces and «Ci vado» on one line. */
  readonly wide = input(false, { transform: booleanAttribute });

  readonly goingToggled = output<void>();
  readonly likeToggled = output<void>();
  readonly actionsOpened = output<void>();
  /** The chips' "Invita": the page opens the night's invite sheet. */
  readonly inviteRequested = output<void>();
  /** Its faces were tapped: the page opens «Chi ci va». */
  readonly peopleRequested = output<void>();
  /** v2: tapped, to open it (or close it, or show it in the panel). */
  readonly opened = output<void>();

  private readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  /** «Chi ci va» is the dancer profiles' (dancerProfile), as on a night's page. */
  protected readonly showsPeople = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.dancerProfile);
  /** "Cerco qualcuno", once gone to: on the flyer and in the chips. */
  protected readonly partner = injectPartnerMark(
    computed(() => this.event().id),
    computed(() => this.socialEnabled && this.going()),
  );

  /** On now: "dalle 20:30" and the LIVE badge, as the map's list has it. */
  protected readonly live = computed(() => isLiveAt(this.event(), this.now()));
  protected readonly when = computed(() => (this.live() ? 'dalle ' : '') + formatClock(this.event().startAt));
  protected readonly place = computed(() => nightPlace(this.event()));
  /** v2's first line: the time, then the town. */
  protected readonly town = computed(() => addressTown(this.event().address));
  /** v2: a price, or nothing in the row (the card says «Prezzo non indicato»). */
  protected readonly hasPrice = computed(() => isPriceKnown(this.event()));
  /** v2, for a screen reader: what the row's tap opens. */
  protected readonly rowLabel = computed(() => {
    const night = this.event();
    return [night.title, this.when(), night.venueName].filter(Boolean).join(', ');
  });
  /** v2's count beside the faces. */
  protected readonly shortGoing = computed(() => {
    const count = this.event().goingCount;
    return count === 1 && this.going() ? 'Ci vai tu' : `${count} ${goingWords(count)}`;
  });
  /** A congress or a concert: in its pin's colours, its pill for its time ("Congresso · 29 nov – 3
   * dic", "Concerto · 21:30") as in /lista, its sign by it and its own Ci vado reward. */
  protected readonly special = computed(() => specialNightBadge(this.event()));
  protected readonly burstKind = computed((): GoBurstKind => this.special()?.type ?? 'REGULAR');
  protected readonly goingWords = goingWords;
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

  protected readonly sparks = SPARKS;
  protected readonly goBurst = signal(false);
  protected readonly likeBurst = signal(false);
  /** v2: the reward's centre in the card, where it was asked for; null, the ✓'s (GoBurst's own). */
  protected readonly burstAt = signal<{ x: string; y: string } | null>(null);

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  /** The row's clip: what grows or shrinks as it opens or closes (v2). */
  private readonly clip = viewChild<ElementRef<HTMLElement>>('clip');
  /** Its opening or closing under way, stopped where it stands if tapped again. */
  private resizing: Animation | null = null;
  private start: { x: number; buzzed: boolean } | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  /** One timer a burst: a new one restarts it. */
  private readonly burstTimers = new Map<WritableSignal<boolean>, ReturnType<typeof setTimeout>>();
  /** A drag or a hold just ended on the card: the click that follows, if the browser sends one
   * (a phone often doesn't), isn't a tap. Forgotten on the next press, so it can't eat that tap. */
  private swallowClick = false;
  /** Asked for here, so its reward shows once the page has said yes (signed out, it opens the login). */
  private wantGoBurst = false;
  private wantLikeBurst = false;

  constructor() {
    // Said here: the reward, and the row brought into view with its chips. Taken back (a quick second
    // slide, or from elsewhere): the reward stops there, rather than run on over a row that's no
    // longer gone to.
    effect(() => {
      const going = this.going();
      untracked(() => {
        if (going && this.wantGoBurst) {
          this.burst(this.goBurst, GO_BURST_MS);
          buzz([12, 50, 24]);
          this.reveal();
        } else if (!going) {
          this.endBurst(this.goBurst);
        }
        this.wantGoBurst = false;
      });
    });
    effect(() => {
      const liked = this.liked();
      untracked(() => {
        if (liked && this.wantLikeBurst) this.burst(this.likeBurst, LIKE_BURST_MS);
        else if (!liked) this.endBurst(this.likeBurst);
        this.wantLikeBurst = false;
      });
    });
    // v2: opened or closed (or another one opened, above it), the reward is over: it never runs on, nor
    // starts again, in the card or the row taking its place. Opened, the whole card is brought into view.
    let wasExpanded = false;
    effect(() => {
      const expanded = this.expanded();
      untracked(() => {
        if (expanded === wasExpanded) return;
        wasExpanded = expanded;
        this.endBurst(this.goBurst);
        this.endBurst(this.likeBurst);
        this.resize(expanded);
      });
    });
    // The click a slide or a hold ends with (a phone sends one after a hold) is stopped on its way down,
    // in the capture phase, before anything in the row hears it: the night's link above all, whose
    // RouterLink navigates whatever preventDefault says, so the menu just opened isn't left behind.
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
      this.burstTimers.forEach((timer) => clearTimeout(timer));
    });
  }

  protected down(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // A new press anywhere on the row: the click a slide or a hold ended with never came, so this one's
    // let through. Before the chips' way out: a tap on Condividi right after sliding to Ci vado was
    // swallowed, as if the chips were off while the reward ran.
    this.swallowClick = false;
    // The chips scroll and take their own taps: no swipe, no hold from there.
    if ((event.target as Element).closest('app-going-chips')) return;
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
    this.wantGoBurst = !this.going();
    if (this.expandable()) this.aim(from);
    this.goingToggled.emit();
  }

  protected toggleLike(): void {
    this.wantLikeBurst = !this.liked();
    this.likeToggled.emit();
  }

  /** v2: the row's tap (on the night's link, which a Ctrl/⌘ click or a middle one still opens in another
   * tab). A click ending a slide or a hold never gets here (see the constructor). */
  protected openTap(event: MouseEvent): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    this.opened.emit();
  }

  /** v2: the reward out of what was pressed, its centre; from a slide, out of the ✓ on the flyer. */
  private aim(from: Element | null): void {
    const card = this.host.querySelector('article');
    const target = from ?? this.host.querySelector('[data-flyer]');
    if (!card || !target) return this.burstAt.set(null);
    const box = card.getBoundingClientRect();
    const at = target.getBoundingClientRect();
    const scale = box.width / card.offsetWidth || 1;
    const x = from ? at.left + at.width / 2 : at.right - 6;
    const y = from ? at.top + at.height / 2 : at.bottom - 6;
    this.burstAt.set({ x: `${Math.round((x - box.left) / scale)}px`, y: `${Math.round((y - box.top) / scale)}px` });
  }

  private burst(on: WritableSignal<boolean>, ms: number): void {
    on.set(true);
    clearTimeout(this.burstTimers.get(on));
    this.burstTimers.set(on, setTimeout(() => on.set(false), ms));
  }

  private endBurst(on: WritableSignal<boolean>): void {
    clearTimeout(this.burstTimers.get(on));
    on.set(false);
  }

  /** Once its chips are in (the next render), or it's open, the whole row in view: the last one above
   * the phones' bottom bar would open them under it. Nothing moves when it's in view already ('nearest');
   * its scroll margins (swipe-row.css) keep it clear of what's stuck at the top and floats at the bottom.
   * Taller than the room between them (an open card on a small phone), its top comes first. Measured by
   * its layout, not its box: the reward's slam shrinks it for a moment. */
  private reveal(): void {
    afterNextRender(() => this.revealNow(), { injector: this.injector });
  }

  private revealNow(): void {
    let block: ScrollLogicalPosition = 'nearest';
    if (this.expandable() && typeof getComputedStyle === 'function') {
      const margins = getComputedStyle(this.host);
      const room = window.innerHeight - parseFloat(margins.scrollMarginTop) - parseFloat(margins.scrollMarginBottom);
      if (this.host.offsetHeight > room) block = 'start';
    }
    this.host.scrollIntoView?.({ block, behavior: still() ? 'auto' : 'smooth' });
  }

  /** v2, opened or closed: from the height it had to the one it has now, its new content fading in and the
   * rows under it following; opened, brought into view once there. Measured here, before the view changes
   * (an effect runs before its component's template is refreshed), from where it stood if it was still on
   * its way. "Riduci movimento", or nothing laid out yet: at once. */
  private resize(expanded: boolean): void {
    const clip = this.clip()?.nativeElement;
    const from = clip && !still() && typeof clip.animate === 'function' ? clip.getBoundingClientRect().height : 0;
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

/** "Riduci movimento": things go where they end up, at once. */
function still(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
