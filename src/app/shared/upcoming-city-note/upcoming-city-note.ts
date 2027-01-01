import { Component, booleanAttribute, input } from '@angular/core';

/** «Bari è in arrivo: …»: what's proposed in a city not open yet waits for it (D21). Its name in the text's
 * colour and what happens next, projected, in amber. `boxed` in the «Segnala» forms, where a plain line was
 * missed. &ngsp; in the template: Angular drops a plain space there. */
@Component({
  selector: 'app-upcoming-city-note',
  host: {
    class: 'block text-[0.8125rem] leading-[1.45] text-amber',
    '[class]': "boxed() ? 'rounded-[0.875rem] border border-amber/45 p-3' : ''",
  },
  template: `<b class="text-(--ev-text)">{{ city() }} è in arrivo:</b>&ngsp;<ng-content />`,
})
export class UpcomingCityNote {
  /** The city's name. */
  readonly city = input.required<string>();
  readonly boxed = input(false, { transform: booleanAttribute });
}
