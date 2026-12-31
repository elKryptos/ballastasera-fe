import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { reducedMotion } from '../../core/utils/reduced-motion';
import { SWIPE_LEARNED_KEY, readStored, writeStored } from '../../core/utils/swipe-hints';

/** How many times the first row has slid by itself: at most PEEK_MAX visits. */
const PEEKS_KEY = 'ballastasera.swipe-peeks';
const PEEK_MAX = 3;
/** How far it slides each way: the whole label under it in sight, «Ci vado» (103px from the row's edge,
 * its icon included) and «Mi piace» (109px), with some room after it. */
const PEEK_GO_PX = 116;
const PEEK_LIKE_PX = 122;
/** The sbirciata: right (Ci vado under it), back, left (Mi piace), back — [ms from its start, px]. */
const PEEK_STEPS: readonly [number, number][] = [
  [0, PEEK_GO_PX],
  [650, 0],
  [1200, -PEEK_LIKE_PX],
  [1850, 0],
];
/** When it starts on a visit: the first rows come in with their flyers still loading and being painted,
 * and a slide begun at 0.7 s skipped frames of 80-120 ms, two or three times, as they came in. */
const VISIT_START_MS = 1500;
/** When it starts from the pill: the page has long settled. */
const TAP_START_MS = 700;

/**
 * How the Serate tab teaches its gesture (canvas, «Come lo scoprono»): the first row slides by itself
 * on a visit, right then left, at most three visits; and a pill says it ("Scorri → Ci vado · ← Mi piace
 * · Tieni premuto: altro"), which slides it again when tapped — both until the visitor has done it
 * once. Remembered in localStorage. With "Riduci movimento" only the pill: nothing moves by itself.
 * Provided by the page: Serate's and Capodanno's.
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
    this.play(VISIT_START_MS);
  }

  /** The pill was tapped: again. */
  play(startMs = TAP_START_MS): void {
    if (!this.isBrowser || reducedMotion()) return;
    this.timers.forEach(clearTimeout);
    this.timers = PEEK_STEPS.map(([ms, px]) => setTimeout(() => this.peek.set(px), startMs + ms));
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
