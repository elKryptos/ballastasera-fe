import { Component, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { CurrentCityService } from '../../core/services/current-city.service';
import { Sheet } from '../sheet/sheet';
import { CITY_CHOICES_SUBTITLE, CITY_CHOICES_TITLE, CityChoices } from './city-choices/city-choices';

/** The pages "Dove balli?" asks on by itself (citta-plan.md C4): the app's lists and map. Never the home,
 * an event's or a place's page, where shared links land. */
const ASKING_PAGES = ['/lista', '/serate', '/mappa', '/scuole'];

/**
 * "Dove balli?" as a sheet (citta-plan.md C4), with the flag cityPicker: from the bottom on phones, a
 * centred card from md up. Mounted once, by the navbar; opened by a CityChip on phones (from md up the chip
 * has its own popover), or by itself the first time nothing says where the visitor dances, on the app's
 * lists and map only. Closing without a choice keeps the city on screen.
 */
@Component({
  selector: 'app-city-picker',
  imports: [Sheet, CityChoices],
  templateUrl: './city-picker.html',
})
export class CityPicker {
  protected readonly currentCity = inject(CurrentCityService);
  private readonly router = inject(Router);

  protected readonly title = CITY_CHOICES_TITLE;
  protected readonly subtitle = CITY_CHOICES_SUBTITLE;

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  private readonly onAskingPage = computed(() => ASKING_PAGES.includes(this.url().split(/[?#]/)[0]));

  constructor() {
    effect(() => {
      if (this.currentCity.needsChoice() && this.onAskingPage()) untracked(() => this.currentCity.openPicker());
    });
  }

  protected openChanged(open: boolean): void {
    if (!open) this.currentCity.closePicker();
  }
}
