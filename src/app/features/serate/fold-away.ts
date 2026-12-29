import { AnimationCallbackEvent } from '@angular/core';
import { reducedMotion } from '../../core/utils/reduced-motion';

const FOLD_MS = 260;

/** An element on its way out (animate.leave): it folds away when `moves`, else (or with "Riduci movimento")
 * it's gone at once. One frame alone is where it ends: it leaves from how it stands. */
export function foldAway(event: AnimationCallbackEvent, moves: boolean, frames: Keyframe[]): void {
  const element = event.target as HTMLElement;
  if (!moves || reducedMotion() || !element.animate) {
    event.animationComplete();
    return;
  }
  element.style.pointerEvents = 'none';
  element.style.overflow = 'clip';
  const fold = element.animate(frames, { duration: FOLD_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' });
  fold.onfinish = fold.oncancel = () => event.animationComplete();
}
