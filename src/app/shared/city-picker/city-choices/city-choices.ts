import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { CityDto } from '../../../core/models/city.model';
import { CitiesService } from '../../../core/services/cities.service';
import { CurrentCityService } from '../../../core/services/current-city.service';
import { UserLocationService } from '../../../core/services/user-location.service';
import { cityNearby, namesList, sortByName } from '../../../core/utils/current-city';
import { CITY_AREA_KM } from '../../../core/utils/geo';
import { RouterLink } from '@angular/router';
import { CONTRIBUTE_URLS } from '../../../core/config/contribute';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';

/** "Dove balli?"'s heading, the same in the phones' sheet (CityPicker) and the popover from md up (CityChip). */
export const CITY_CHOICES_TITLE = 'Dove balli?';
export const CITY_CHOICES_SUBTITLE = 'La ricordiamo noi: la prossima volta apri già lì.';

/**
 * The body of "Dove balli?" (citta-plan.md C4), in the sheet and in the popover alike: the open cities,
 * the current one marked; "Usa la mia posizione" once there's more than one to choose from; the cities
 * "in arrivo" as a line of text (C6), since they can't be picked. Picking one picks it everywhere
 * (CurrentCityService.select) and says so with `chosen`, for the popover to close.
 */
@Component({
  selector: 'app-city-choices',
  imports: [RouterLink],
  templateUrl: './city-choices.html',
  host: { class: 'flex flex-col gap-4' },
})
export class CityChoices {
  protected readonly currentCity = inject(CurrentCityService);
  private readonly citiesService = inject(CitiesService);
  private readonly userLocation = inject(UserLocationService);

  /** Shown right now: each opening starts clean and fetches what's "in arrivo" (cached after the first time). */
  readonly open = input(true);
  readonly chosen = output<void>();

  protected readonly areaKm = CITY_AREA_KM;
  protected readonly locating = this.userLocation.locating;
  protected readonly sortedCities = computed(() => sortByName(this.currentCity.cities()));
  private readonly upcoming = signal<CityDto[]>([]);
  protected readonly upcomingNames = computed(() => namesList(this.upcoming()));
  /** «Segnala» for the cities in arrivo (communitySubmissions, D21): a venue there, with its city when
   * there's only one, or a night. */
  protected readonly contributeEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.communitySubmissions);
  protected readonly contributeUrls = CONTRIBUTE_URLS;
  protected readonly upcomingCityQuery = computed(() => {
    const upcoming = this.upcoming();
    return upcoming.length === 1 ? { city: upcoming[0].id } : {};
  });
  /** Why "Usa la mia posizione" picked nothing: one "in arrivo" near, nothing near, a position refused. */
  protected readonly notice = signal<string | null>(null);
  /** The open cities failed to load again on opening (the server or the network down). */
  protected readonly citiesFailed = signal(false);

  constructor() {
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        this.notice.set(null);
        // The open cities failed to load with the page: asked again, or there'd be nothing to pick.
        if (!this.currentCity.cities().length) {
          this.citiesFailed.set(false);
          this.currentCity.resolve().subscribe({ error: () => this.citiesFailed.set(true) });
        }
        // Missing, only the "Presto anche a" line is: the open cities are still there to pick.
        this.citiesService.getUpcoming().subscribe({ next: (cities) => this.upcoming.set(cities), error: () => undefined });
      });
    });
  }

  /** Off to a «Segnala» page: the picker closes behind it. */
  protected leave(): void {
    this.currentCity.closePicker();
    this.chosen.emit();
  }

  protected choose(city: CityDto): void {
    this.currentCity.select(city);
    this.chosen.emit();
  }

  /** The nearest open city, if the visitor is in one's reach; asked on this tap only. */
  protected async locate(): Promise<void> {
    this.notice.set(null);
    const result = await this.userLocation.locate();
    if (!result.ok) {
      this.notice.set(result.message);
      return;
    }
    const nearby = cityNearby(this.currentCity.cities(), this.upcoming(), result.position);
    if (!nearby) this.notice.set('Vicino a te non ci siamo ancora: scegli la città più comoda.');
    else if ('open' in nearby) this.choose(nearby.open);
    else this.notice.set(`A ${nearby.upcoming.name} non ci siamo ancora: stiamo arrivando.`);
  }
}
