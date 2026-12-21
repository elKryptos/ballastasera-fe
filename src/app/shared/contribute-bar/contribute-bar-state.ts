import { Service, signal } from '@angular/core';

/** «Segnala», shared by the pages and the top bar. Whether the page's «Segnala» bar (or Serate's line of
 * Milano and Filtri) has scrolled away under the top bar: its «+» then says «Segnala» (canvas «Scroll», D).
 * Whoever sets it clears it on the way out. And «Cosa vuoi segnalare?», the one sheet (the navbar's): opened
 * by the top bar's «+», or by an empty day of Serate with that day. */
@Service()
export class ContributeBarState {
  readonly passed = signal(false);
  readonly sheetOpen = signal(false);
  /** The empty day it was opened for (nightOf), or null: any day. */
  readonly sheetDay = signal<number | null>(null);

  openSheet(day: number | null = null): void {
    this.sheetDay.set(day);
    this.sheetOpen.set(true);
  }
}
