import { Component, computed, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { CityDto } from '../../core/models/city.model';
import { cityChoiceLabel } from '../../core/utils/upcoming-city';
import { SELECT_MENU_CLASS, SELECT_TRIGGER_CLASS } from '../select-field';

/** «Città» in the «Segnala» forms and in «Diventa organizzatore»: Spartan's select, as the times'
 * (TimeSelect), with a pin. A city in arrivo (D21) says so beside its name. */
@Component({
  selector: 'app-city-select',
  imports: [ReactiveFormsModule, HlmSelectImports],
  host: { class: 'block' },
  template: `
    <hlm-select class="block" [formControl]="control()" [itemToString]="labelOf()" (valueChange)="changed($event)">
      <hlm-select-trigger [buttonId]="fieldId()" [class]="triggerClass">
        <svg viewBox="0 0 24 24" class="size-4.5 shrink-0 text-(--ev-mint)" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
        <hlm-select-value placeholder="Scegli la città" />
      </hlm-select-trigger>
      <hlm-select-content *hlmSelectPortal [class]="menuClass">
        @for (city of cities(); track city.id) {
        <hlm-select-item [value]="city.id" class="min-h-11 cursor-pointer rounded-[0.625rem] ps-3 text-base">
          {{ city.name }}
          @if (!city.isActive) {
          <span class="ms-auto shrink-0 rounded-lg border border-amber/55 bg-(--ev-waiting-bg) px-2 py-0.5 text-[0.6875rem] font-extrabold whitespace-nowrap text-(--ev-waiting)">In arrivo</span>
          }
        </hlm-select-item>
        }
      </hlm-select-content>
    </hlm-select>
  `,
})
export class CitySelect {
  readonly control = input.required<FormControl<number | '' | null>>();
  readonly cities = input.required<readonly CityDto[]>();
  /** The button's id, for the label's "for". */
  readonly fieldId = input.required<string>();
  /** Another city picked by hand, not set by the form. */
  readonly picked = output<void>();

  protected readonly triggerClass = SELECT_TRIGGER_CLASS;
  protected readonly menuClass = SELECT_MENU_CLASS;
  protected readonly labelOf = computed(() => {
    const cities = this.cities();
    return (id: number | '' | null) => {
      const city = cities.find((one) => one.id === id);
      return city ? cityChoiceLabel(city) : '';
    };
  });

  /** The select says both its picks and the form's own changes: only on a pick is the control still behind. */
  protected changed(id: unknown): void {
    if (id !== this.control().value) this.picked.emit();
  }
}
