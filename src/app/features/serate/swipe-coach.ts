import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';

/** Once the visitor has slid a row (or acted on one), the coaching stops for good. */
const LEARNED_KEY = 'ballastasera.swipe-learned';
/** The night page's tip (injectSwipeTip) has been given: once, ever. */
const TIP_KEY = 'ballastasera.swipe-tip';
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

  readonly learned = signal(this.read(LEARNED_KEY) === 'true');
  /** How far the first row is slid by the sbirciata right now. */
  readonly peek = signal(0);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach(clearTimeout));
  }

  /** On a visit, once there are rows: the sbirciata, unless it's been seen enough. */
  peekOnVisit(): void {
    if (this.visited || this.learned()) return;
    this.visited = true;
    const peeks = Number(this.read(PEEKS_KEY) ?? 0);
    if (peeks >= PEEK_MAX) return;
    this.write(PEEKS_KEY, String(peeks + 1));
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
    this.write(LEARNED_KEY, 'true');
  }

  private read(key: string): string | null {
    return this.isBrowser ? readKey(key) : null;
  }

  private write(key: string, value: string): void {
    if (this.isBrowser) writeKey(key, value);
  }
}

/**
 * «Come lo scoprono», point 4: whoever says Ci vado on a night's page is told, once, that in the
 * Serate tab a slide does it ("Lo sai? Dalla lista basta scorrere"). Not whoever has slid a row
 * already. Returns what to call once Ci vado is saved there.
 */
export function injectSwipeTip(): () => void {
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  const toasts = inject(ToastService);
  return () => {
    if (!isBrowser || readKey(LEARNED_KEY) === 'true' || readKey(TIP_KEY) === 'true') return;
    writeKey(TIP_KEY, 'true');
    toasts.show('Lo sai? Dalla lista basta scorrere');
  };
}

function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeKey(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage off (private mode): it coaches again next time, no harm.
  }
}
