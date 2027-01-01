import { Component, computed, input } from '@angular/core';
import { danceStyleNameColor } from '../../core/config/dance-styles';

/** A night's style as a capsule in its own colour, tint and ink, on Serate's card. */
@Component({
  selector: 'app-dance-style-tag',
  host: {
    class: 'inline-flex h-5.5 items-center rounded-full px-2.25 text-xs font-bold whitespace-nowrap',
    '[style.color]': 'color()',
    '[style.background-color]': 'tint()',
  },
  template: '{{ name() }}',
})
export class DanceStyleTag {
  readonly name = input.required<string>();
  protected readonly color = computed(() => danceStyleNameColor(this.name()));
  protected readonly tint = computed(() => `color-mix(in srgb, ${this.color()} 16%, transparent)`);
}
