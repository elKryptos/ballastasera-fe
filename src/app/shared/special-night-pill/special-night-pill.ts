import { Component, computed, input } from '@angular/core';
import { SpecialNightBadge } from '../../core/utils/special-night';

/** "Congresso · 29 nov – 3 dic" or "Concerto · 21:30" on a special night's card in a list (/lista,
 * Serate), in its pin's gradient, where a night has its time. With a type of its own, so it reads the
 * same whatever line it sits in. Short of room on a phone the kind is cut ("Congr… · 29 nov – 3
 * dic"), never its when. Dark text: white wouldn't read on the congress's amber end at this size;
 * where a pin's gradient is too deep for it (a concert's), the badge brings a lighter one (pill). */
@Component({
  selector: 'app-special-night-pill',
  host: { '[style.background]': 'background()' },
  template: `
    <span class="kind">{{ badge().kind }}</span>
    <span class="dates"><span aria-hidden="true">· </span>{{ badge().when }}</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      min-width: 0;
      gap: 0.25em;
      padding: 0.1875rem 0.4375rem;
      border-radius: 0.4375rem;
      color: #2a0a1f;
      font: 800 0.625rem/1 var(--font-body);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      white-space: nowrap;
    }

    .kind {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .dates {
      flex-shrink: 0;
    }
  `,
})
export class SpecialNightPill {
  readonly badge = input.required<SpecialNightBadge>();

  protected readonly background = computed(() => {
    const [from, to] = this.badge().pill;
    return `linear-gradient(90deg, ${from}, ${to})`;
  });
}
