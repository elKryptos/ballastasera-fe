import { Service, signal } from '@angular/core';

/** Whether the page's «Segnala» bar has scrolled away under the top bar: the top bar's «+» then says
 * «Segnala» (canvas «Scroll», D). The bar sets it and clears it on the way out. */
@Service()
export class ContributeBarState {
  readonly passed = signal(false);
}
