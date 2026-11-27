import {
  Component,
  DestroyRef,
  WritableSignal,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventCardDto } from '../../../core/models/event.model';
import { NightSummary } from '../../../shared/night-summary/night-summary';

/** How far the row follows the finger, at most. */
const MAX_PX = 150;
/** Past this, letting go says it: Ci vado to the right, Mi piace to the left. */
const COMMIT_PX = 90;
/** Under this a move is still a tap (or a hold). */
const MOVE_PX = 8;
/** Held still this long: the quick actions. */
const HOLD_MS = 500;
/** The reward's run (the bursts in swipe-row.css), then it goes. */
const BURST_MS = 900;

/** Mi piace: the heart's eight sparks, all round it. */
const SPARKS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i * Math.PI) / 4;
  return { dx: `${Math.round(Math.cos(angle) * 22)}px`, dy: `${Math.round(Math.sin(angle) * 22)}px` };
});

/** Ci vado: confetti in the four colours of the map's pins, thrown up. */
const CONFETTI = [
  { dx: '-26px', dy: '-30px', color: '#ff4d6d' },
  { dx: '-8px', dy: '-38px', color: '#ffa24c' },
  { dx: '12px', dy: '-34px', color: '#2dd4bf' },
  { dx: '26px', dy: '-22px', color: '#8b5cf6' },
  { dx: '-30px', dy: '-10px', color: '#2dd4bf' },
  { dx: '30px', dy: '-4px', color: '#ff4d6d' },
];

/**
 * One night of the Serate tab you act on with a finger (canvas "Menu rivisto", the Prova): slide it
 * right for "Ci vado", left for "Mi piace" — what's under it says which, and a short buzz says it's
 * far enough — hold it for the quick actions, tap it to open the night. The ✓ and ♥ with their counts
 * on its right say there's something to do; the marks on its flyer, what's done, with a pop, confetti
 * for Ci vado and a heart's burst for Mi piace. The chips that follow Ci vado go under it (content).
 * Screen readers and keyboards get the same three actions as buttons.
 */
@Component({
  selector: 'app-swipe-row',
  imports: [RouterLink, NightSummary],
  templateUrl: './swipe-row.html',
  styleUrl: './swipe-row.css',
  host: { class: 'block' },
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

  readonly goingToggled = output<void>();
  readonly likeToggled = output<void>();
  readonly actionsOpened = output<void>();

  private readonly drag = signal<number | null>(null);
  protected readonly dragging = computed(() => this.drag() !== null);
  protected readonly offset = computed(() => this.drag() ?? this.peek());
  protected readonly goReveal = computed(() => Math.min(1, Math.max(0, this.offset()) / 50));
  protected readonly likeReveal = computed(() => Math.min(1, Math.max(0, -this.offset()) / 50));
  protected readonly goCommit = computed(() => this.offset() >= COMMIT_PX);
  protected readonly likeCommit = computed(() => this.offset() <= -COMMIT_PX);
  protected readonly goLabel = computed(() =>
    this.going() ? (this.goCommit() ? 'Non ci vado più' : 'Togli') : this.goCommit() ? 'Ci vado!' : 'Ci vado',
  );
  protected readonly likeLabel = computed(() =>
    this.liked() ? (this.likeCommit() ? 'Non mi piace più' : 'Togli') : this.likeCommit() ? 'Mi piace!' : 'Mi piace',
  );

  protected readonly sparks = SPARKS;
  protected readonly confetti = CONFETTI;
  protected readonly goBurst = signal(false);
  protected readonly likeBurst = signal(false);

  private start: { x: number; buzzed: boolean } | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  private burstTimers: ReturnType<typeof setTimeout>[] = [];
  /** A drag or a hold just ended on the card: the click that follows isn't a tap. */
  private swallowClick = false;
  /** Asked for here, so its reward shows once the page has said yes (signed out, it opens the login). */
  private wantGoBurst = false;
  private wantLikeBurst = false;

  constructor() {
    effect(() => {
      if (this.going() && untracked(() => this.wantGoBurst)) this.burst(this.goBurst);
      untracked(() => (this.wantGoBurst = false));
    });
    effect(() => {
      if (this.liked() && untracked(() => this.wantLikeBurst)) this.burst(this.likeBurst);
      untracked(() => (this.wantLikeBurst = false));
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.holdTimer);
      this.burstTimers.forEach(clearTimeout);
    });
  }

  protected down(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // A finger keeps its events on the row it started on; a mouse is made to, or leaving the row
    // mid-drag would leave it hanging.
    if (event.pointerType === 'mouse') (event.currentTarget as Element).setPointerCapture(event.pointerId);
    this.start = { x: event.clientX, buzzed: false };
    this.drag.set(0);
    clearTimeout(this.holdTimer);
    this.holdTimer = setTimeout(() => {
      if (this.start === null || Math.abs(this.drag() ?? 0) > MOVE_PX) return;
      this.start = null;
      this.drag.set(null);
      this.swallowClick = true;
      buzz(15);
      this.actionsOpened.emit();
    }, HOLD_MS);
  }

  protected move(event: PointerEvent): void {
    if (this.start === null) return;
    const dx = Math.max(-MAX_PX, Math.min(MAX_PX, event.clientX - this.start.x));
    if (Math.abs(dx) > MOVE_PX) clearTimeout(this.holdTimer);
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
    this.start = null;
    this.drag.set(null);
  }

  protected click(event: MouseEvent): void {
    if (!this.swallowClick) return;
    this.swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }

  protected toggleGoing(): void {
    this.wantGoBurst = !this.going();
    this.goingToggled.emit();
  }

  protected toggleLike(): void {
    this.wantLikeBurst = !this.liked();
    this.likeToggled.emit();
  }

  private burst(on: WritableSignal<boolean>): void {
    on.set(true);
    this.burstTimers.push(setTimeout(() => on.set(false), BURST_MS));
  }
}

/** A short buzz where the phone has one (Android): the threshold passed, the hold taken. */
function buzz(ms: number): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms);
}
