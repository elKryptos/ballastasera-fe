import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { SWIPE_LEARNED_KEY, readStored, writeStored } from '../../core/utils/swipe-hints';

/** How many times the first row has slid by itself: at most PEEK_MAX visits. */
const PEEKS_KEY = 'ballastasera.swipe-peeks';
const PEEK_MAX = 3;
/** The sbirciata: right (Ci vado under it), back, left (Mi piace), back — [ms from now, px]. */
const PEEK_STEPS: readonly [number, number][] = [
  [700, 72],
  [1350, 0],
  [1900, -72],
  [2550, 0],
];

/**
 * How the Serate tab teaches its gesture (canvas, «Come lo scoprono»): the first row slides by itself
 * on a visit, right then left, at most three visits; and a pill says it ("Scorri → Ci vado · ← Mi piace
 * · Tieni premuto: altro"), which slides it again when tapped — both until the visitor has done it
 * once. Remembered in localStorage. With "Riduci movimento" only the pill: nothing moves by itself.
 * Provided by the Serate page.
 */
@Injectable()
export class SwipeCoach {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private timers: ReturnType<typeof setTimeout>[] = [];
  /** This visit already had its sbirciata (or skipped it): once per visit. */
  private visited = false;

  readonly learned = signal(readStored(SWIPE_LEARNED_KEY) === 'true');
  /** How far the first row is slid by the sbirciata right now. */
  readonly peek = signal(0);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach(clearTimeout));
  }

  /** On a visit, once there are rows: the sbirciata, unless it's been seen enough. */
  peekOnVisit(): void {
    if (this.visited || this.learned()) return;
    this.visited = true;
    const peeks = Number(readStored(PEEKS_KEY) ?? 0);
    if (peeks >= PEEK_MAX) return;
    writeStored(PEEKS_KEY, String(peeks + 1));
    this.play();
  }

  /** The pill was tapped: again. */
  play(): void {
    if (!this.isBrowser || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.timers.forEach(clearTimeout);
    this.timers = PEEK_STEPS.map(([ms, px]) => setTimeout(() => this.peek.set(px), ms));
  }

  /** A row was slid or acted on: no more coaching. */
  done(): void {
    this.timers.forEach(clearTimeout);
    this.peek.set(0);
    if (this.learned()) return;
    this.learned.set(true);
    writeStored(SWIPE_LEARNED_KEY, 'true');
  }
}
