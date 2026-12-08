import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, Service, WritableSignal, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, map } from 'rxjs';
import { CityDto } from '../models/city.model';
import { parseStoredCityId, pickCurrentCity } from '../utils/current-city';
import { AuthService } from './auth.service';
import { CitiesService } from './cities.service';
import { MapViewStateService } from './map-view-state.service';
import { UsersService } from './users.service';

/** The browser's city: the only one without login, and still there after logging out. */
const STORAGE_KEY = 'ballastasera.city';

/**
 * The city the whole app shows (citta-plan.md, flag cityPicker): /lista, /serate, /scuole, /mappa and
 * the home read it, and "Dove balli?" (CityChoices: CityPicker's sheet, a CityChip's popover) writes it. Picked once per visit (pickCurrentCity); each
 * choice is kept in the browser and, signed in, in the account (PATCH /users/me/city) without waiting
 * for it. In memory for the visit, like MapViewStateService.
 */
@Service()
export class CurrentCityService {
  private readonly citiesService = inject(CitiesService);
  private readonly usersService = inject(UsersService);
  private readonly auth = inject(AuthService);
  private readonly mapViewState = inject(MapViewStateService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly citiesSignal = signal<CityDto[]>([]);
  /** Every pick tells its readers, the same city again too: the map, panned away, goes back to it. */
  private readonly citySignal = signal<CityDto | null>(null, { equal: () => false });
  private readonly needsChoiceSignal = signal(false);
  private readonly pickerOpenSignal = signal(false);

  /** The open cities, once resolve() has loaded them. */
  readonly cities = this.citiesSignal.asReadonly();
  readonly city = this.citySignal.asReadonly();
  /** "Dove balli?" should ask: nothing said where the visitor dances. Only in the browser. */
  readonly needsChoice = this.needsChoiceSignal.asReadonly();
  /** "Dove balli?"'s sheet is open (CityPicker, mounted once by the navbar): asked by a CityChip on phones
   * (from md up the chip has its own popover), or by CityPicker itself when needsChoice. */
  readonly pickerOpen = this.pickerOpenSignal.asReadonly();

  /** Loads the open cities (cached for the visit) and, the first time, picks the current one. Every
   * page that shows a city calls it; it answers with the current city. */
  resolve(): Observable<CityDto | null> {
    return this.citiesService.getCities().pipe(
      map((cities) => {
        this.citiesSignal.set(cities);
        if (!this.citySignal()) {
          const user = this.auth.currentUser();
          const pick = pickCurrentCity(cities, {
            mapCenter: this.mapViewState.center,
            preferredCityId: user?.preferredCityId,
            storedCityId: this.readStored(),
          });
          this.citySignal.set(pick.city);
          this.needsChoiceSignal.set(this.isBrowser && pick.needsChoice);
          // The account's city chosen on another device: the browser keeps it too, for after logout.
          if (pick.source === 'account' && pick.city) this.writeStored(pick.city.id);
          // Chosen signed out, now signed in to an account without one (citta-plan.md C2): it goes to the account,
          // once, since the account has it from then on. Only on an explicit null: a user stored before the
          // field (undefined) may have one, and /auth/me says so behind it.
          if (pick.source === 'browser' && pick.city && user?.preferredCityId === null) this.saveToAccount(pick.city.id);
        }
        return this.citySignal();
      }),
    );
  }

  /** The visitor picks a city ("Dove balli?"): every page follows, and it's saved. Only an open one: the
   * backend refuses one "in arrivo" (404). */
  select(city: CityDto): void {
    if (!city.isActive) return;
    this.citySignal.set(city);
    this.needsChoiceSignal.set(false);
    this.pickerOpenSignal.set(false);
    this.writeStored(city.id);
    const user = this.auth.currentUser();
    if (user && user.preferredCityId !== city.id) this.saveToAccount(city.id);
  }

  openPicker(): void {
    this.pickerOpenSignal.set(true);
  }

  /** "Dove balli?" closed without a choice (✕, Esc, a tap outside). Asked on its own (needsChoice), the
   * city on screen stays and is saved, so it isn't asked again (citta-plan.md C4). */
  closePicker(): void {
    this.pickerOpenSignal.set(false);
    if (this.needsChoiceSignal()) this.dismissChoice();
  }

  private dismissChoice(): void {
    const city = this.citySignal();
    if (city) this.select(city);
    else this.needsChoiceSignal.set(false);
  }

  /** Not waited on: the choice already applies. If the save fails, the next visit opens on the account's
   * city again (it wins over the browser's), not on this one. */
  private saveToAccount(cityId: number): void {
    this.usersService.setPreferredCity(cityId).subscribe({ error: () => undefined });
  }

  private readStored(): number | null {
    if (!this.isBrowser) return null;
    try {
      return parseStoredCityId(localStorage.getItem(STORAGE_KEY));
    } catch {
      return null;
    }
  }

  private writeStored(cityId: number): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(STORAGE_KEY, String(cityId));
    } catch {
      // Storage blocked (private mode): the choice still applies for this visit.
    }
  }
}

/**
 * For a page with its own city (NightsList for /lista and /serate, SchoolList), with the flag cityPicker
 * on: its cities and its city are the app's (CurrentCityService), and follow it when it changes ("Dove
 * balli?", opened from the page's CityChip or another's). In an injection context, in the browser.
 */
export function followCurrentCity(
  cities: WritableSignal<CityDto[]>,
  cityId: WritableSignal<number | null>,
  onError: () => void,
): void {
  const currentCity = inject(CurrentCityService);
  currentCity
    .resolve()
    .pipe(takeUntilDestroyed(inject(DestroyRef)))
    .subscribe({ next: () => cities.set(currentCity.cities()), error: onError });
  effect(() => {
    const city = currentCity.city();
    if (city) untracked(() => cityId.set(city.id));
  });
}
