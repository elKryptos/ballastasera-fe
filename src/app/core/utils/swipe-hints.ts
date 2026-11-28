import { PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ToastService } from '../services/toast.service';

/** Once the visitor has slid a Serate row (or acted on one), the coaching stops for good: the Serate
 * tab's (SwipeCoach) and the night page's tip (injectSwipeTip). */
export const SWIPE_LEARNED_KEY = 'ballastasera.swipe-learned';
/** The night page's tip has been given: once, ever. */
const TIP_KEY = 'ballastasera.swipe-tip';

/**
 * «Come lo scoprono», point 4: whoever says Ci vado on a night's page is told, once, that in the
 * Serate tab a slide does it ("Lo sai? Dalla lista basta scorrere"). Not whoever has slid a row
 * already. Returns what to call once Ci vado is saved there.
 */
export function injectSwipeTip(): () => void {
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  const toasts = inject(ToastService);
  return () => {
    if (!isBrowser || readStored(SWIPE_LEARNED_KEY) === 'true' || readStored(TIP_KEY) === 'true') return;
    writeStored(TIP_KEY, 'true');
    toasts.show('Lo sai? Dalla lista basta scorrere');
  };
}

/** A coaching key from localStorage: null where storage is off (private mode) or absent (the server). */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Storage off or absent: the coaching just comes again next time, no harm. */
export function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // See above.
  }
}
