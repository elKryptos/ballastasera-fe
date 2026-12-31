import { DestroyRef, Signal, computed, effect, inject, signal, untracked } from '@angular/core';
import { BurstAt, GoBurstKind, RunningBurst } from './go-burst/go-burst';

/** How long each reward runs (go-burst.css), then it goes. */
const GO_MS = 1800;
const LIKE_MS = 1500;
const PARTNER_MS = 1500;

/** One reward of a night: Ci vado's, Mi piace's or «Cerco partner»'s. */
interface Reward {
  readonly on: Signal<boolean>;
  readonly at: Signal<BurstAt | null>;
  /** Pressed here: it runs once the page has said yes (signed out, it opens the login instead), out of `at`. Pressed
   * to take it back, nothing to celebrate. */
  ask(at: BurstAt | null): void;
  end(): void;
}

export interface Rewards {
  readonly go: Reward;
  readonly like: Reward;
  readonly partner: Reward;
  /** Those running, for GoBurst to draw. */
  readonly running: Signal<RunningBurst[]>;
  /** All over at once: they never run on, nor start again, over what takes their place. */
  end(): void;
}

/**
 * The rewards of a night's row or of the desktop panel: each runs where it was asked for, and nowhere else (the
 * marks on the flyer leap everywhere: FreshMarks). Taken back, or refused by the backend, it stops. Call from an
 * injection context.
 */
export function injectRewards(night: {
  kind: Signal<GoBurstKind>;
  going: Signal<boolean>;
  liked: Signal<boolean>;
  /** «Cerco partner» is on and its sheet out of the way: its reward comes with its mark. */
  partnerShown: Signal<boolean>;
  /** Ci vado's reward has just started. */
  goStarted?: () => void;
}): Rewards {
  const go = injectReward(night.going, GO_MS, night.goStarted);
  const like = injectReward(night.liked, LIKE_MS);
  const partner = injectReward(night.partnerShown, PARTNER_MS);
  return {
    go,
    like,
    partner,
    running: computed(() => [
      ...(go.on() ? [{ kind: night.kind(), at: go.at() }] : []),
      ...(like.on() ? [{ kind: 'LIKE' as const, at: like.at() }] : []),
      ...(partner.on() ? [{ kind: 'PARTNER' as const, at: partner.at() }] : []),
    ]),
    end: () => [go, like, partner].forEach((reward) => reward.end()),
  };
}

function injectReward(said: Signal<boolean>, ms: number, started?: () => void): Reward {
  const on = signal(false);
  const at = signal<BurstAt | null>(null);
  let asked = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const end = () => {
    clearTimeout(timer);
    asked = false;
    on.set(false);
  };
  effect(() => {
    const now = said();
    untracked(() => {
      if (!now) return end();
      if (!asked) return;
      asked = false;
      on.set(true);
      clearTimeout(timer);
      timer = setTimeout(() => on.set(false), ms);
      started?.();
    });
  });
  inject(DestroyRef).onDestroy(() => clearTimeout(timer));

  return {
    on: on.asReadonly(),
    at: at.asReadonly(),
    ask: (from) => {
      asked = !said();
      at.set(from);
    },
    end,
  };
}

/** Where a reward comes out of, in its card: the middle of the button pressed or, from a slide, the mark on that
 * corner of the flyer. The card may be slid or shrunk meanwhile (its transform). */
export function burstAt(card: HTMLElement | null, from: Element | null, corner?: 'top' | 'bottom'): BurstAt | null {
  if (!card || !from) return null;
  const box = card.getBoundingClientRect();
  const at = from.getBoundingClientRect();
  const scale = box.width / card.offsetWidth || 1;
  const x = corner ? at.right - 6 : at.left + at.width / 2;
  const y = corner === 'top' ? at.top + 6 : corner === 'bottom' ? at.bottom - 6 : at.top + at.height / 2;
  return { x: `${Math.round((x - box.left) / scale)}px`, y: `${Math.round((y - box.top) / scale)}px` };
}
