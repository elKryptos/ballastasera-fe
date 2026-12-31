import { Component, computed, input } from '@angular/core';

/** While the nights load: the rows' own shape, so nothing jumps when they come in. */
@Component({
  selector: 'app-rows-placeholder',
  template: `
    @for (row of rows(); track row) {
    <div class="flex h-26 animate-pulse items-center gap-3 rounded-[1.125rem] p-2">
      <div class="h-22 w-16.5 shrink-0 rounded-xl bg-(--ev-raised)"></div>
      <div class="flex min-w-0 flex-1 flex-col gap-1.5">
        <div class="h-3.5 w-1/3 rounded-md bg-(--ev-raised)"></div>
        <div class="h-4 w-3/4 rounded-md bg-(--ev-raised)"></div>
        <div class="h-3.5 w-1/2 rounded-md bg-(--ev-raised)"></div>
      </div>
    </div>
    }
  `,
  host: { class: 'flex flex-col gap-0.5 rounded-3xl bg-(--ev-surface)/40 p-1.5', 'aria-hidden': 'true' },
})
export class RowsPlaceholder {
  readonly count = input(4);

  protected readonly rows = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
