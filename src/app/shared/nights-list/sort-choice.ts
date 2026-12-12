import { Component, inject } from '@angular/core';
import { NightsList, SORTS } from './nights-list';

let nextId = 0;

/** "Ordina" in Filtri, for the page's NightsList (/serate, /lista): Orario | Distanza | Più popolari,
 * segmented. Distanza asks for the position first (NightsList.selectSort). Put it in the dialog with
 * the attribute filtersLead, to come first. */
@Component({
  selector: 'app-sort-choice',
  template: `
    <h3 [id]="headingId" class="text-[0.6875rem] font-extrabold tracking-[0.11em] text-(--ev-soft) uppercase">Ordina</h3>
    <div role="group" [attr.aria-labelledby]="headingId"
      class="flex rounded-[0.875rem] border border-(--ev-edge) bg-(--ev-raised) p-0.75">
      @for (option of sorts; track option.value) {
      <button type="button"
        class="h-9 flex-1 cursor-pointer rounded-[0.6875rem] text-[0.8125rem] font-bold text-(--ev-soft) aria-pressed:bg-(--ev-text) aria-pressed:font-extrabold aria-pressed:text-ground"
        [attr.aria-pressed]="list.sort() === option.value" [disabled]="list.locating()" (click)="list.selectSort(option.value)">
        {{ option.label }}
      </button>
      }
    </div>
  `,
  host: { class: 'flex flex-col gap-2.5', role: 'region', '[attr.aria-labelledby]': 'headingId' },
})
export class SortChoice {
  protected readonly list = inject(NightsList);
  protected readonly sorts = SORTS;
  protected readonly headingId = `sort-choice-${++nextId}`;
}
