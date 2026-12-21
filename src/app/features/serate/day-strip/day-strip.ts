import {
  Component,
  DestroyRef,
  ElementRef,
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

/** One day of the strip: its night (nightOf), what it shows and what it says to a screen reader. */
export interface StripDay {
  night: number;
  /** "Oggi", then "Lun", "Mar"… */
  name: string;
  /** The day of the month. */
  num: number;
  /** 0 = Sunday, as Date.getDay: its colour (--ev-day-N). */
  weekday: number;
  /** How many nights it has: a dot each, four at most. */
  count: number;
  /** "Lunedì 21 dicembre, 3 serate". */
  label: string;
}

/** A day's width and the gap after it, on a phone: how far a day takes the strip. */
const PHONE_DAY_PX = 56;
/** A mouse has to move this far before it drags the strip rather than taps a day. */
const DRAG_PX = 5;
/** After a drag, the click its release makes doesn't pick the day under it. */
const DRAG_SWALLOW_MS = 250;

/**
 * The days at the top of Serate v2 (docs/serate-v2.md, phase 3): every day the backend gave, a dot for each
 * night (four at most) in the day's colour, the one being looked at filled with it. A tap goes to that day,
 * nothing is filtered; an empty day says so with a «+» (to «Segnala» one, communitySubmissions). On a phone
 * it slides: with a finger, or a mouse dragged, its wheel turned sideways (but at the strip's ends, where
 * the page goes on). On a desktop a week at a time, with arrows; a trackpad moves it too.
 */
@Component({
  selector: 'app-day-strip',
  templateUrl: './day-strip.html',
  styleUrl: './day-strip.css',
  host: { class: 'block' },
})
export class DayStrip {
  readonly days = input.required<readonly StripDay[]>();
  /** The day the list is at. */
  readonly active = input<number | null>(null);
  /** A week at a time, with arrows (desktop). */
  readonly paged = input(false, { transform: booleanAttribute });
  /** Empty days offer a «+». */
  readonly canAdd = input(false, { transform: booleanAttribute });

  /** A day with nights: go to it. */
  readonly picked = output<number>();
  /** An empty day's «+». */
  readonly addPicked = output<number>();

  private readonly row = viewChild.required<ElementRef<HTMLElement>>('row');
  protected readonly dragging = signal(false);
  /** Paged: whether there's a week before or after the ones in view. */
  protected readonly atStart = signal(true);
  protected readonly atEnd = signal(true);
  protected readonly dots = (count: number) => Array.from({ length: Math.min(count, 4) });
  protected readonly label = computed(() => (this.paged() ? 'Giorni, una settimana alla volta' : 'Giorni'));

  /** The day being looked at, filled with its colour: where it stands in the strip. Another day, it slides
   * there and takes that day's colour on the way, rather than the fill jumping. */
  protected readonly pill = signal<{ x: number; w: number; weekday: number } | null>(null);
  /** Its first place is taken at once (no slide in from the strip's start); from then on it slides. */
  protected readonly pillReady = signal(false);

  private drag: { x: number; left: number; id: number; moved: boolean } | null = null;
  private dragEnded = 0;
  /** The first time the strip is brought to a day it's there at once; then it slides. */
  private broughtOnce = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    effect(() => {
      this.active();
      this.days();
      this.paged();
      untracked(() => afterNextRenderOnce(() => this.placePill()));
    });
    // The day being looked at stays in view: a phone keeps two days before it, a desktop turns to its week.
    // Once for each day (or layout): the list's clock ticking anew mustn't undo an arrow or a drag.
    let brought = '';
    effect(() => {
      const active = this.active();
      const paged = this.paged();
      const known = this.days().some((day) => day.night === active);
      const key = `${active}:${paged}`;
      if (!known || key === brought) return;
      brought = key;
      untracked(() => afterNextRenderOnce(() => this.bring(active, paged)));
    });
    afterNextRender(() => {
      const row = this.row().nativeElement;
      // The wheel, sideways (a passive listener can't stop the page): only on a phone's strip, and not at its
      // ends, so the page still scrolls past them.
      const wheel = (event: WheelEvent) => {
        if (this.paged() || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        const max = row.scrollWidth - row.clientWidth;
        if ((event.deltaY > 0 && row.scrollLeft >= max - 1) || (event.deltaY < 0 && row.scrollLeft <= 0)) return;
        event.preventDefault();
        row.scrollLeft += event.deltaY;
      };
      row.addEventListener('wheel', wheel, { passive: false });
      // The pill follows its day when the days change size (a desktop's week is a share of the strip).
      const resized = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.placePill()) : null;
      resized?.observe(row);
      destroyRef.onDestroy(() => {
        row.removeEventListener('wheel', wheel);
        resized?.disconnect();
      });
      this.turned();
    });
  }

  protected tap(day: StripDay): void {
    if (Date.now() < this.dragEnded) return;
    if (day.count) this.picked.emit(day.night);
    else if (this.canAdd()) this.addPicked.emit(day.night);
  }

  /** Paged: the week before or after. */
  protected turn(by: -1 | 1): void {
    const row = this.row().nativeElement;
    row.scrollBy?.({ left: by * row.clientWidth, behavior: calm() ? 'auto' : 'smooth' });
  }

  /** Paged: the arrows follow the strip, however it moved (an arrow, a trackpad). */
  protected turned(): void {
    const row = this.row().nativeElement;
    this.atStart.set(row.scrollLeft <= 1);
    this.atEnd.set(row.scrollLeft >= row.scrollWidth - row.clientWidth - 1);
  }

  /** A mouse dragging the strip (a finger slides it by itself). */
  protected grab(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || event.button !== 0 || this.paged()) return;
    this.drag = { x: event.clientX, left: this.row().nativeElement.scrollLeft, id: event.pointerId, moved: false };
  }

  protected pull(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || !(event.buttons & 1)) return;
    const row = this.row().nativeElement;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > DRAG_PX) {
      drag.moved = true;
      row.setPointerCapture?.(drag.id);
      this.dragging.set(true);
    }
    if (drag.moved) row.scrollLeft = drag.left - dx;
  }

  protected drop(): void {
    const drag = this.drag;
    this.drag = null;
    if (!drag?.moved) return;
    this.dragEnded = Date.now() + DRAG_SWALLOW_MS;
    this.dragging.set(false);
  }

  private bring(active: number | null, paged: boolean): void {
    const row = this.row().nativeElement;
    const index = this.days().findIndex((day) => day.night === active);
    if (index < 0) return;
    if (paged) {
      const page = Math.floor(index / 7);
      const first = row.children[page * 7] as HTMLElement | undefined;
      if (first) row.scrollTo?.({ left: leftIn(row, first), behavior: calm() ? 'auto' : 'smooth' });
    } else if (!this.dragging()) {
      row.scrollTo?.({ left: Math.max(0, (index - 2) * PHONE_DAY_PX), behavior: calm() || !this.broughtOnce ? 'auto' : 'smooth' });
    }
    this.broughtOnce = true;
  }

  /** The pill onto the day being looked at (none: no pill, the day's own fill shows). */
  private placePill(): void {
    const row = this.row().nativeElement;
    const days = this.days();
    const index = days.findIndex((day) => day.night === this.active());
    const day = index < 0 ? undefined : row.querySelectorAll<HTMLElement>('.day')[index];
    if (!day?.offsetWidth) {
      this.pill.set(null);
      this.pillReady.set(false);
      return;
    }
    this.pill.set({ x: leftIn(row, day), w: day.offsetWidth, weekday: days[index].weekday });
    if (!this.pillReady() && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => this.pillReady.set(!!this.pill()));
    }
  }
}

/** Where a day starts in the strip's scrolled content. */
function leftIn(row: HTMLElement, day: HTMLElement): number {
  return day.offsetParent === row ? day.offsetLeft : day.offsetLeft - row.offsetLeft;
}

function calm(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Once the strip is laid out: in a test or on the server there's nothing to scroll. */
function afterNextRenderOnce(run: () => void): void {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
}
