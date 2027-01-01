import { Component, Injector, afterNextRender, computed, effect, inject, input, untracked, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { BrnSelect } from '@spartan-ng/brain/select';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { startWith, switchMap } from 'rxjs';
import { timeSlots } from '../../../../../core/utils/event-schedule';
import { SELECT_MENU_CLASS, SELECT_TRIGGER_CLASS } from '../../../../../shared/select-field';

/** "Inizia alle" / "Finisce alle" in "2 · Quando": Spartan's select over the quarters of an hour, round the
 * clock (timeSlots). It opens with the picked one in the middle, or the usual one (opensAt), so there's
 * room to scroll both ways. An end goes on from the start (after): what's past midnight is under «Giorno dopo». */
@Component({
  selector: 'app-time-select',
  imports: [ReactiveFormsModule, HlmSelectImports],
  host: { class: 'block' },
  template: `
    <hlm-select class="block" [formControl]="control()">
      <hlm-select-trigger [buttonId]="fieldId()" [class]="triggerClass">
        <hlm-select-value placeholder="--:--" />
      </hlm-select-trigger>
      <hlm-select-content *hlmSelectPortal [class]="menuClass">
        @if (emptyLabel(); as label) {
        <!-- In sight wherever the list is scrolled to; over its padding too, or the times show above it. -->
        <hlm-select-item value="" class="sticky -top-1 z-1 rounded-t-none bg-popover">{{ label }}</hlm-select-item>
        }
        @for (slot of sameDay(); track slot) {
        <hlm-select-item [value]="slot" class="scroll-mt-8 font-mono">{{ slot }}</hlm-select-item>
        }
        @if (nextDay().length) {
        <hlm-select-group class="p-0">
          <hlm-select-label class="font-bold">Giorno dopo</hlm-select-label>
          @for (slot of nextDay(); track slot) {
          <hlm-select-item [value]="slot" class="scroll-mt-8 font-mono">{{ slot }}</hlm-select-item>
          }
        </hlm-select-group>
        }
      </hlm-select-content>
    </hlm-select>
  `,
})
export class TimeSelect {
  readonly control = input.required<FormControl<string>>();
  /** The button's id, for the label's "for". */
  readonly fieldId = input.required<string>();
  /** A first option that leaves it empty, for a time that may not be known («Non lo so»). */
  readonly emptyLabel = input<string>();
  /** Where the list opens with no time picked. */
  readonly opensAt = input<string>();
  /** The start, for an end on the same night: the list goes on from it, round to the same time the day after. */
  readonly after = input('');
  protected readonly triggerClass = SELECT_TRIGGER_CLASS;
  protected readonly menuClass = SELECT_MENU_CLASS;

  private readonly time = toSignal(
    toObservable(this.control).pipe(switchMap((control) => control.valueChanges.pipe(startWith(control.value)))),
    { initialValue: '' },
  );
  /** The quarters, plus the saved time when it's off them. */
  private readonly slots = computed(() => timeSlots(this.time()));
  protected readonly sameDay = computed(() => this.slots().filter((slot) => !this.after() || slot > this.after()));
  protected readonly nextDay = computed(() => this.slots().filter((slot) => this.after() && slot <= this.after()));

  private readonly select = viewChild.required(BrnSelect);

  constructor() {
    const injector = inject(Injector);
    effect(() => {
      const select = this.select();
      if (!select.isExpanded() || !select.items().length) return;
      // After the select's own move, to the picked time or to the first of the list.
      untracked(() => afterNextRender(() => this.showTime(), { injector }));
    });
  }

  private showTime(): void {
    const { items, keyManager } = this.select();
    const time = this.time() || this.opensAt();
    const index = items().findIndex((item) => item.value() === time);
    if (!time || index === -1) return;
    keyManager.setActiveItem(index);
    const row = document.getElementById(items()[index].id());
    const list = row?.closest<HTMLElement>('hlm-select-content');
    if (row && list) list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
  }
}
