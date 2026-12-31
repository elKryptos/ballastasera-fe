import { Component, inject } from '@angular/core';
import { SwipeCoach } from './swipe-coach';

/** How the rows work, until the visitor has done it once (SwipeCoach, the page's): a tap slides the first one. */
@Component({
  selector: 'app-swipe-pill',
  template: `
    <button type="button" (click)="coach.play()"
      class="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-[0.84375rem] font-semibold text-(--ev-soft)">
      <span>Scorri → <strong class="text-(--ev-text)">Ci vado</strong></span>
      <span aria-hidden="true">·</span>
      <span>← <strong class="text-(--ev-like)">Mi piace</strong></span>
      <span aria-hidden="true">·</span>
      <span>Tieni premuto: altro</span>
    </button>
  `,
  host: { class: 'block' },
})
export class SwipePill {
  protected readonly coach = inject(SwipeCoach);
}
