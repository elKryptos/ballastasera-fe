import { Component, computed, input } from '@angular/core';
import { NightTitle } from '../../core/utils/event-filters';

/** A day's title, over its block of rows (.ev-day-block): its name in its weekday's colour, its date, how many
 * nights. The heading is the page's, at its own level. */
@Component({
  selector: 'h2[appDayTitle], h3[appDayTitle]',
  template: `
    <span class="font-display text-[1.3125rem] leading-6.5 font-extrabold" [style.color]="color()">{{ title().name }}</span>
    @if (title().date) {
    <span class="min-w-0 truncate text-[0.84375rem] font-semibold text-(--ev-soft)">{{ title().date }}</span>
    }
    @if (count()) {
    <span class="ml-auto shrink-0 text-[0.8125rem] font-semibold whitespace-nowrap text-(--ev-soft)">{{ count() }} {{ count() === 1 ? 'serata' : 'serate' }}</span>
    }
  `,
  host: { class: 'flex items-baseline gap-2 px-1.5 pb-2' },
})
export class DayTitle {
  readonly title = input.required<NightTitle>({ alias: 'appDayTitle' });
  /** 0: not said. */
  readonly count = input(0);

  protected readonly color = computed(() => `var(--ev-day-${this.title().weekday})`);
}
