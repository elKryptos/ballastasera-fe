import { NgTemplateOutlet } from '@angular/common';
import { Component, booleanAttribute, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { EventType } from '../../core/models/event.model';
import { VenueType } from '../../core/models/venue.model';
import { EventPinIcon, VenuePinIcon } from '../event-filters/pin-icons';
import { MovingEventPin } from '../moving-event-pin/moving-event-pin';
import { MovingVenuePin } from '../moving-venue-pin/moving-venue-pin';

export interface Choice<T> {
  value: T;
  label: string;
  /** Its own colour in the "segmented" look (a CSS colour, e.g. var(--ev-free)); else sky blue. */
  color?: string;
  /** The kind of venue whose map badge goes over the label, in the "tiles" look: it moves once picked. */
  pin?: VenueType;
  /** The night's map pin over the label, in the "pins" look: it moves as on the map once picked. */
  eventPin?: EventType;
}

/** The looks of SerataNuova.dc.html: "Che tipo di serata" (two columns), chips that wrap, and "Dove" /
 * "Ingresso" (the two halves of a switch). With colours, each half has a dot of its own, kept once it's
 * filled, so picking moves nothing. Tiles are «Che cos'è» (chosen on 01/01 in Claude Design, B): a venue's
 * kinds in one row, each under its badge from the map, ticked once picked. Pins are a proposed night's
 * «Tipo» (Claude Design, A): the same tiles, taller, under the nights' own pins. */
type Appearance = 'grid' | 'chips' | 'segmented' | 'tiles' | 'pins';

/** The picked option's colour: sky blue in the nights' form, which keeps rose for «Pubblica serata»;
 * inverted (cream by night, ink by day) in "Il tuo account". */
type Tone = 'pick' | 'invert';

/** Grid and chips are the same button (h-11, rounded-xl), laid out differently: the form's
 * buttons all share one shape. */
const BUTTON: Record<Appearance, string> = {
  grid: 'h-11 rounded-xl border text-sm font-bold',
  chips: 'h-11 rounded-xl border px-3.5 text-sm font-bold',
  segmented: 'flex h-10 items-center justify-center gap-1.5 rounded-[0.625rem] text-sm font-bold [--choice:var(--ev-pick)]',
  tiles: 'flex h-19.5 flex-col items-center justify-center gap-1.75 rounded-[0.625rem] px-0.5 text-[0.8125rem] font-bold',
  // The room over the pin is for a congress's rays and fireworks and a concert's waves and notes, whole.
  pins: 'flex h-26 flex-col items-center justify-end gap-1.5 overflow-hidden rounded-[0.625rem] px-0.5 pb-3 text-[0.8125rem] font-bold',
};
const TILE_ON = 'bg-(--ev-pick)/14 text-(--ev-text) inset-ring-2 inset-ring-(--ev-pick)';
/** Picked, in sky blue or in the option's own colour. Whole class strings, so Tailwind finds them. */
const ON: Record<Appearance, string> = {
  grid: 'border-(--ev-pick) bg-(--ev-pick) text-(--ev-on-pick)',
  chips: 'border-(--ev-pick) bg-(--ev-pick) text-(--ev-on-pick)',
  segmented: 'bg-(--choice) text-(--ev-on-pick)',
  tiles: TILE_ON,
  pins: TILE_ON,
};
/** Picked, inverted: the same in every look. */
const ON_INVERT = 'border-(--ev-invert-bg) bg-(--ev-invert-bg) text-(--ev-invert-text)';
const OFF: Record<Appearance, string> = {
  grid: 'border-line bg-(--ev-surface) text-lead',
  chips: 'border-line bg-(--ev-surface) text-lead',
  segmented: 'text-lead',
  tiles: 'text-(--ev-text)',
  pins: 'text-(--ev-text)',
};
/** One row in a box of its own, for the looks that fill it. */
const ROW = 'grid grid-flow-col rounded-[0.875rem] bg-(--ev-surface) p-1';
/** As wide as each other, but never narrower than their word: on a small phone «Bar» gives way to «Ristorante». */
const TILE_ROW = `${ROW} auto-cols-[minmax(max-content,1fr)] gap-0.5`;
const GROUP: Record<Appearance, string> = {
  grid: 'grid grid-cols-2 gap-1.5',
  chips: 'flex flex-wrap gap-1.5',
  segmented: `${ROW} auto-cols-fr gap-1.5`,
  tiles: TILE_ROW,
  pins: TILE_ROW,
};

/** "segmented" with each choice as wide as its label and the same room around them all («Ingresso»: «A pagamento»
 * is twice «Gratis»). On the smallest phones (320px) without the dots and a little smaller, to keep that room. */
const FITTED_ROW = `${ROW} gap-1.5 max-[359px]:gap-0.5`;
const FITTED_BUTTON = 'whitespace-nowrap max-[359px]:text-[0.8125rem] max-[359px]:*:hidden';

/** A form control picked by tapping: one value. */
@Component({
  selector: 'app-choice-group',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ChoiceGroup), multi: true }],
  imports: [NgTemplateOutlet, EventPinIcon, MovingEventPin, MovingVenuePin, VenuePinIcon],
  host: { class: 'block' },
  templateUrl: './choice-group.html',
})
export class ChoiceGroup<T> implements ControlValueAccessor {
  readonly choices = input.required<Choice<T>[]>();
  /** What the group is, for screen readers: its visible label sits outside it. */
  readonly label = input.required<string>();
  readonly appearance = input<Appearance>('chips');
  readonly tone = input<Tone>('pick');
  /** It may stay empty: tapping the picked one again unpicks it (the value turns null). */
  readonly clearable = input(false, { transform: booleanAttribute });
  /** In the "segmented" look, each choice as wide as its label needs rather than all alike. */
  readonly fitted = input(false, { transform: booleanAttribute });

  protected readonly selected = signal<T | null>(null);
  protected readonly disabled = signal(false);
  private onChange: (value: T | null) => void = () => {};
  private onTouched: () => void = () => {};

  protected groupClass(): string {
    return this.fitted() ? FITTED_ROW : GROUP[this.appearance()];
  }

  protected buttonClass(on: boolean): string {
    const appearance = this.appearance();
    const picked = this.tone() === 'invert' ? ON_INVERT : ON[appearance];
    const button = this.fitted() ? `${BUTTON[appearance]} ${FITTED_BUTTON}` : BUTTON[appearance];
    return `cursor-pointer disabled:cursor-default disabled:opacity-50 ${button} ${on ? picked : OFF[appearance]}`;
  }

  protected isOn(value: T): boolean {
    return this.selected() === value;
  }

  protected pick(value: T): void {
    const next = this.clearable() && this.isOn(value) ? null : value;
    this.selected.set(next);
    this.onChange(next);
    this.onTouched();
  }

  writeValue(value: T | null): void {
    this.selected.set(value);
  }

  registerOnChange(fn: (value: T | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }
}
