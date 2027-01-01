import { Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { danceStyleNameColor } from '../../../../../core/config/dance-styles';
import { DanceStyleDto } from '../../../../../core/models/dance-style.model';

/** «Stili» (chosen on 01/01 in Claude Design, B): every style in sight in one box, as «Tipo», a tap each to
 * pick or drop it. No list to open and close: whoever adds many nights would pay for it at each one. Once
 * picked it's filled with its own colour, a check where its dot was, so nothing moves. */
@Component({
  selector: 'app-style-picker',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StylePicker), multi: true }],
  host: { class: 'block' },
  templateUrl: './style-picker.html',
})
export class StylePicker implements ControlValueAccessor {
  /** Undefined while they load, none if they couldn't be. */
  readonly styles = input.required<readonly DanceStyleDto[] | undefined>();
  /** The id of its visible label. */
  readonly labelledBy = input.required<string>();

  protected readonly picked = signal<readonly number[]>([]);
  protected readonly disabled = signal(false);
  protected readonly colorOf = danceStyleNameColor;
  private onChange: (ids: number[]) => void = () => {};
  private onTouched: () => void = () => {};

  protected toggle(id: number): void {
    const ids = this.picked();
    const next = ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id];
    this.picked.set(next);
    this.onChange(next);
    this.onTouched();
  }

  writeValue(ids: number[] | null): void {
    this.picked.set(ids ?? []);
  }

  registerOnChange(fn: (ids: number[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }
}
