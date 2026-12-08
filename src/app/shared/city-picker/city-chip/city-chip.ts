import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, PLATFORM_ID, inject, input, signal, viewChild } from '@angular/core';
import { CurrentCityService } from '../../../core/services/current-city.service';
import { CITY_CHOICES_SUBTITLE, CITY_CHOICES_TITLE, CityChoices } from '../city-choices/city-choices';

/** Tailwind's md: from here up "Dove balli?" is a popover under the chip, below it the sheet. */
const WIDE_SCREEN = '(min-width: 768px)';

let nextId = 0;

/**
 * The app's city on a page (/lista, /serate, /scuole, /mappa), with the flag cityPicker: "📍 Milano e
 * dintorni ▾", in the place each page had its <select> of cities. 'inline' takes the line's own text;
 * 'floating' is a chip on the map. On phones it opens "Dove balli?" from the bottom (CityPicker, in the
 * navbar); from md up its own popover, under it: native (popover + popovertarget, so Esc, a click outside
 * and the focus are the browser's), placed by city-chip.css.
 */
@Component({
  selector: 'app-city-chip',
  imports: [CityChoices],
  templateUrl: './city-chip.html',
  styleUrl: './city-chip.css',
  host: { class: 'contents' },
})
export class CityChip {
  readonly variant = input<'inline' | 'floating'>('inline');
  protected readonly currentCity = inject(CurrentCityService);

  protected readonly title = CITY_CHOICES_TITLE;
  protected readonly subtitle = CITY_CHOICES_SUBTITLE;
  protected readonly popoverId = `city-popover-${++nextId}`;
  protected readonly wide = signal(false);
  /** Its content is there only while open: each opening starts clean. */
  protected readonly popoverOpen = signal(false);
  private readonly popover = viewChild.required<ElementRef<HTMLElement>>('popover');

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const query = window.matchMedia(WIDE_SCREEN);
    const update = () => this.wide.set(query.matches);
    update();
    query.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', update));
  }

  /** On phones the sheet; from md up popovertarget opens the popover by itself. */
  protected clicked(): void {
    if (!this.wide()) this.currentCity.openPicker();
  }

  protected toggled(event: Event): void {
    this.popoverOpen.set((event as ToggleEvent).newState === 'open');
  }

  protected chosen(): void {
    this.popover().nativeElement.hidePopover();
  }
}
