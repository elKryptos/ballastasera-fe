import { Component, inject, input, output } from '@angular/core';
import { EVENT_TYPE_LABELS } from '../../core/config/map-pins';
import { EventFiltersService } from '../../core/services/event-filters.service';

/** One active filter, shown as a chip that removes it. */
export interface ActiveChip {
  key: string;
  label: string;
  remove: () => void;
}

/** The shared filters (EventFiltersService) that are on, one chip each: styles, types, "Gratis". A page
 * puts its own first (the map's layer, the list's order). */
export function filterChips(filters: EventFiltersService): ActiveChip[] {
  const chips: ActiveChip[] = [];
  for (const name of filters.styles()) {
    chips.push({ key: `style:${name}`, label: name, remove: () => filters.toggleStyle(name) });
  }
  for (const type of filters.types()) {
    chips.push({ key: `type:${type}`, label: EVENT_TYPE_LABELS[type], remove: () => filters.toggleType(type) });
  }
  if (filters.freeOnly()) {
    chips.push({ key: 'free', label: 'Gratis', remove: () => filters.freeOnly.set(false) });
  }
  return chips;
}

/** "Filtri", with how many are on: the map's toolbar and /lista's. A chip of its own on the map
 * (pointer events on, its shadow --ev-chip-shadow). */
@Component({
  selector: 'app-filters-button',
  template: `
    <button type="button"
      class="pointer-events-auto flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-(--ev-edge) bg-(--ev-surface) px-3 text-sm font-semibold text-(--ev-text) shadow-(--ev-chip-shadow)"
      (click)="opened.emit()" aria-haspopup="dialog" [attr.aria-label]="count() ? 'Filtri, ' + count() + ' attivi' : 'Filtri'">
      <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.2"
        stroke-linecap="round" aria-hidden="true">
        <path d="M4 6h16M7 12h10M10 18h4" />
      </svg>
      Filtri
      @if (count()) {
      <span
        class="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-(--ev-badge-bg) px-1 text-[0.6875rem] font-extrabold text-(--ev-badge-text)"
        aria-hidden="true">{{ count() }}</span>
      }
    </button>
  `,
  host: { class: 'contents' },
})
export class FiltersButton {
  readonly count = input(0);
  readonly opened = output<void>();
}

/** The active filters' chips and "Azzera", under the days: the map's toolbar and /lista's. On phones
 * the chips scroll sideways, "Azzera" kept at the row's end; from md up they wrap, "Azzera" right after
 * them. Its sides are --ev-row-pad, as DateRangeChips'. "Azzera" clears the shared filters and emits
 * `cleared` for the page to reset its own, as the dialog does. */
@Component({
  selector: 'app-active-filter-chips',
  template: `
    <ul class="ev-scroll-row flex min-w-0 flex-1 gap-2 overflow-x-auto py-1 pl-(--ev-row-pad,0px) md:flex-initial md:flex-wrap"
      aria-label="Filtri attivi">
      @for (chip of chips(); track chip.key) {
      <li class="shrink-0">
        <button type="button"
          class="pointer-events-auto flex h-8 cursor-pointer items-center gap-1 rounded-[0.625rem] bg-(--ev-primary) pr-2 pl-3 text-[0.8125rem] font-semibold text-(--ev-on-primary) shadow-(--ev-chip-shadow)"
          (click)="chip.remove()" [attr.aria-label]="'Togli il filtro ' + chip.label">
          {{ chip.label }}
          <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2.4"
            stroke-linecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </li>
      }
    </ul>
    <button type="button"
      class="pointer-events-auto h-8 shrink-0 cursor-pointer self-start rounded-full bg-(--ev-surface) px-3 text-[0.8125rem] font-bold text-(--ev-link) shadow-(--ev-chip-shadow) mt-1 md:bg-transparent md:px-1"
      (click)="clearAll()">
      Azzera
    </button>
  `,
  host: { class: 'flex items-center gap-2 pr-(--ev-row-pad,0px)' },
})
export class ActiveFilterChips {
  private readonly filters = inject(EventFiltersService);
  readonly chips = input.required<ActiveChip[]>();
  readonly cleared = output<void>();

  protected clearAll(): void {
    this.filters.clear();
    this.cleared.emit();
  }
}
