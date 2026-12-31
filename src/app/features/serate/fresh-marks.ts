import { DestroyRef, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { PartnerMarkService } from '../../core/services/partner-mark.service';
import { dialogOutMs } from '../../core/utils/dialog-motion';

/** A little longer than the leap itself (.mark-leap, FlyerMarks). */
const LEAP_MS = 900;

/** The marks just put on a night's flyer (Ci vado's ✓, the ♥, «Cerco partner»), which leap in. */
export interface FreshMarks {
  readonly going: Signal<boolean>;
  readonly like: Signal<boolean>;
  readonly partner: Signal<boolean>;
  /** «Cerco partner» is on, and its confirmation's sheet no longer closing over the page: its mark is there. */
  readonly partnerShown: Signal<boolean>;
  /** Over at once: the marks are about to be drawn again somewhere else (a row opening), or for another night. */
  clear(): void;
  /** A row closing: what was said while it was open leaps once more in the row, where it's new. */
  replay(): void;
}

/**
 * One rule for the three marks of a Serate v2 night, wherever they're drawn (its row, open or closed, and the
 * desktop panel): each leaps when it's just been said, whichever of them it was said in, and is simply there
 * otherwise (the list loading, a row opening, a change the backend refused put back). Said in a phone's open
 * row, it leaps in the closed one too, the first time it's seen there. Call from an injection context.
 */
export function injectFreshMarks(eventId: Signal<string>, partnerOn: Signal<boolean>): FreshMarks {
  const marks = { going: signal(false), like: signal(false), partner: signal(false) };
  const partnerWaiting = signal(false);
  const timers = new Map<keyof typeof marks, ReturnType<typeof setTimeout>>();
  /** Said since the last clear (since the row opened), and not taken back. */
  const said = new Set<keyof typeof marks>();

  const end = (mark: keyof typeof marks) => {
    clearTimeout(timers.get(mark));
    said.delete(mark);
    marks[mark].set(false);
    if (mark === 'partner') partnerWaiting.set(false);
  };
  const leap = (mark: keyof typeof marks) => {
    end(mark);
    said.add(mark);
    marks[mark].set(true);
    timers.set(mark, setTimeout(() => marks[mark].set(false), LEAP_MS));
  };
  const clear = () => (['going', 'like', 'partner'] as const).forEach(end);

  inject(EventEngagementService)
    .changes.pipe(takeUntilDestroyed())
    .subscribe(({ eventId: id, field, delta, undone }) => {
      if (id !== eventId()) return;
      const mark = field === 'goingCount' ? 'going' : 'like';
      if (delta > 0 && !undone) leap(mark);
      else end(mark);
    });
  inject(PartnerMarkService)
    .changes.pipe(takeUntilDestroyed())
    .subscribe(({ eventId: id, on, undone }) => {
      if (id !== eventId()) return;
      end('partner');
      if (!on || undone) return;
      partnerWaiting.set(true);
      timers.set('partner', setTimeout(() => leap('partner'), dialogOutMs()));
    });
  inject(DestroyRef).onDestroy(() => timers.forEach((timer) => clearTimeout(timer)));

  return {
    going: marks.going.asReadonly(),
    like: marks.like.asReadonly(),
    partner: marks.partner.asReadonly(),
    partnerShown: computed(() => partnerOn() && !partnerWaiting()),
    clear,
    replay: () => {
      const again = [...said];
      clear();
      again.forEach(leap);
    },
  };
}
