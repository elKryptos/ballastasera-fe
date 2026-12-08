import { DestroyRef, Injectable, InjectionToken, PLATFORM_ID, Provider, computed, effect, inject, signal, untracked } from '@angular/core';
import { Location, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { CityDto } from '../../core/models/city.model';
import { EventCardDto } from '../../core/models/event.model';
import { CitiesService } from '../../core/services/cities.service';
import { CityEventsService } from '../../core/services/city-events.service';
import { followCurrentCity } from '../../core/services/current-city.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { EventFiltersService } from '../../core/services/event-filters.service';
import { MapViewStateService } from '../../core/services/map-view-state.service';
import { UserLocationService } from '../../core/services/user-location.service';
import {
  compareByLiveThenStart,
  dateRangeFromSlug,
  eventNight,
  isHalloweenEvent,
  listedNight,
  matchesEventFilters,
  nightHeading,
  nightOf,
  rangeLastNight,
} from '../../core/utils/event-filters';
import { distanceKm, startingCity } from '../../core/utils/geo';

/** Keeps the LIVE badges current, and drops a night once it's over, with the page left open. */
const CLOCK_TICK_MS = 30 * 1000;

export type AreaId = 'city' | 'near10' | 'near3' | 'near1';

export const AREAS: readonly { id: AreaId; label: string; km: number | null }[] = [
  // The city with its province (cityBounds): up to ~50 km out.
  { id: 'city', label: 'Tutta la città', km: null },
  // The city without the farther hinterland.
  { id: 'near10', label: 'Entro 10 km', km: 10 },
  { id: 'near3', label: 'Entro 3 km', km: 3 },
  { id: 'near1', label: 'Entro 1,5 km', km: 1.5 },
];

export type ListSort = 'time' | 'distance' | 'popular';

export const SORTS: readonly { value: ListSort; label: string }[] = [
  { value: 'time', label: 'Orario' },
  { value: 'distance', label: 'Distanza' },
  { value: 'popular', label: 'Più popolari' },
];

export interface NightsListItem {
  event: EventCardDto;
  /** From the visitor, once their position is known. */
  km: number | null;
}

export interface NightsListGroup {
  night: number;
  /** "Stasera · giovedì 26 novembre". */
  heading: string;
  items: NightsListItem[];
}

export interface NightsListOptions {
  /** The map's own filters too (styles, type of night, price: EventFiltersService), or only its days. */
  mapFilters: boolean;
  sort: ListSort;
}

const NIGHTS_LIST_OPTIONS = new InjectionToken<NightsListOptions>('NightsListOptions');

/**
 * The nights of a city by day, for the two lists that show them: the Serate tab (compact, by
 * popularity, its own few filters) and the map's Lista (every filter the map has). One request per
 * city (CityEventsService, cached for a few minutes); the day — shared with the map — the distance
 * and the order all work on that copy, client-side. Distances need the visitor's position, asked
 * only when they pick a distance or sort by it. Provided by each list page, so each keeps its own
 * city, area and order; build it with `provideNightsList`.
 */
@Injectable()
export class NightsList {
  private readonly options = inject(NIGHTS_LIST_OPTIONS);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);
  private readonly citiesService = inject(CitiesService);
  private readonly cityEvents = inject(CityEventsService);
  private readonly mapViewState = inject(MapViewStateService);
  private readonly userLocation = inject(UserLocationService);
  private readonly engagement = inject(EventEngagementService);
  private readonly filters = inject(EventFiltersService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  /** The app's city (citta-plan.md): the pages show its CityChip instead of their <select>. */
  readonly cityPickerOn = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.cityPicker);

  readonly cities = signal<CityDto[]>([]);
  readonly cityId = signal<number | null>(null);
  readonly city = computed(() => this.cities().find((city) => city.id === this.cityId()) ?? null);

  readonly area = signal<AreaId>('city');
  readonly areaKm = computed(() => AREAS.find((area) => area.id === this.area())?.km ?? null);
  readonly sort = signal<ListSort>(this.options.sort);

  readonly error = signal(false);
  readonly locating = this.userLocation.locating;
  /** Why a distance couldn't be used (position refused or failed). */
  readonly locateMessage = signal<string | null>(null);
  readonly now = signal(Date.now());

  private readonly entry = computed(() => {
    const id = this.cityId();
    return id === null ? undefined : this.cityEvents.entries().get(id);
  });
  readonly hasData = computed(() => this.entry() !== undefined);

  private readonly items = computed<NightsListItem[]>(() => {
    const state = this.filters.state();
    const filters = this.options.mapFilters
      ? state
      : { ...state, styles: new Set<string>(), types: new Set<EventCardDto['eventType']>(), freeOnly: false };
    const now = this.now();
    const position = this.userLocation.position();
    const maxKm = this.areaKm();
    return (this.entry()?.events ?? [])
      .filter((event) => matchesEventFilters(event, filters, now))
      .map((event) => ({
        event,
        km: position ? distanceKm(position, { lat: event.latitude, lng: event.longitude }) : null,
      }))
      .filter((item) => maxKm === null || (item.km !== null && item.km <= maxKm));
  });

  /** The soonest night not over yet that the signed-in visitor said "Ci vado" to, among the city's
   * (whatever the filters): the Serate tab's «Ci vai» card. Follows the ✓ toggles as they happen. */
  readonly nextGoing = computed<EventCardDto | null>(() => {
    const now = this.now();
    return (
      (this.entry()?.events ?? [])
        .filter((event) => this.engagement.isGoing(event.id) && Date.parse(event.endAt) > now)
        .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0] ?? null
    );
  });

  /** On Halloween's days (the 'halloween' range), its own nights first. */
  readonly halloween = computed(() => this.filters.range() === 'halloween');

  readonly groups = computed<NightsListGroup[]>(() => {
    const now = this.now();
    const sorted = this.comparator(now);
    const compare = this.halloween()
      ? (a: NightsListItem, b: NightsListItem) =>
          Number(isHalloweenEvent(b.event)) - Number(isHalloweenEvent(a.event)) || sorted(a, b)
      : sorted;
    const range = this.filters.range();
    const byNight = new Map<number, NightsListItem[]>();
    for (const item of this.items()) {
      // Under the first of its nights the days picked take in: a congress on since yesterday is under Domani's.
      const night = listedNight(item.event, range, now) ?? eventNight(item.event, now);
      const items = byNight.get(night);
      if (items) items.push(item);
      else byNight.set(night, [item]);
    }
    return Array.from(byNight, ([night, items]) => ({
      night,
      heading: nightHeading(night, now),
      items: items.sort(compare),
    })).sort((a, b) => a.night - b.night);
  });

  /** "Mostra N serate" in the filters dialog. */
  readonly resultCount = computed(() => (this.hasData() ? this.items().length : null));

  readonly countLabel = computed(() => {
    const count = this.items().length;
    const km = this.areaKm();
    const where = km === null ? `in tutta ${this.city()?.name ?? 'la città'}` : `entro ${formatKm(km)}`;
    if (count === 0) return `Nessuna serata ${where}`;
    return `${count} ${count === 1 ? 'serata' : 'serate'} ${where}`;
  });

  /** The backend caps the city's events (earliest first): only worth saying when the picked days
   * reach past the last night it returned. */
  readonly truncatedForRange = computed(() => {
    const entry = this.entry();
    if (!entry?.truncated) return false;
    const lastNight = rangeLastNight(this.filters.range(), this.now());
    if (lastNight === null) return true;
    const latestStart = Math.max(...entry.events.map((event) => Date.parse(event.startAt)));
    return lastNight >= nightOf(latestStart);
  });

  constructor() {
    // A link straight to a search — the lesson's «Le serate di stasera»: ?quando=stasera (or domani,
    // weekend). Each is a fresh search for that day (every kind of night; styles and price stay,
    // they're the visitor's own taste), applied once and then dropped from the URL: from there on
    // the chips are the state. replaceState, not a router navigation: one now would cut short the
    // route's view transition, still running.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const range = dateRangeFromSlug(params.get('quando'));
      if (!range) return;
      this.filters.range.set(range);
      this.filters.types.set(new Set());
      if (this.isBrowser) {
        const clean = this.router.createUrlTree([], {
          relativeTo: this.route,
          queryParams: { quando: null },
          queryParamsHandling: 'merge',
        });
        this.location.replaceState(this.router.serializeUrl(clean));
      }
    });

    if (this.isBrowser && this.cityPickerOn) {
      // The app's city (CurrentCityService), the same on every page.
      followCurrentCity(this.cities, this.cityId, () => this.error.set(true));
    } else if (this.isBrowser) {
      // Same list the map uses, cached for the visit (CitiesService). The city starts as the one the
      // map was last looking at, else the visitor's, else Milano's.
      this.citiesService
        .getCities()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (cities) => {
            this.cities.set(cities);
            if (this.cityId() === null && cities.length) {
              this.cityId.set(startingCity(cities, this.mapViewState.center, this.userLocation.position()).id);
            }
          },
          error: () => this.error.set(true),
        });
    }

    if (this.isBrowser) {
      // One request for every heart on the page, and one for every ✓, instead of one per card.
      this.engagement.syncAllLikes();
      this.engagement.syncAllGoing();

      interval(CLOCK_TICK_MS)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.now.set(Date.now()));
    }

    // A new city: its events, unless they're cached and fresh.
    effect(() => {
      const city = this.city();
      if (city) untracked(() => this.load(city));
    });
  }

  retry(): void {
    const city = this.city();
    if (city) this.load(city, true);
  }

  /** A distance needs the visitor's position: asked on this tap, the first time. Refused or failed,
   * the area stays as it was and the reason shows. */
  async selectArea(area: AreaId): Promise<void> {
    const needsPosition = AREAS.find((option) => option.id === area)?.km != null;
    if (needsPosition && !(await this.ensurePosition())) return;
    this.area.set(area);
  }

  /** False when it couldn't be picked (by distance, without a position). */
  async selectSort(sort: ListSort): Promise<boolean> {
    if (sort === 'distance' && !(await this.ensurePosition())) return false;
    this.sort.set(sort);
    return true;
  }

  /** "Tutta Milano, tutte le date": the widest search there is. */
  showEverything(): void {
    this.area.set('city');
    this.filters.range.set('all');
    if (this.options.mapFilters) this.filters.clear();
  }

  /** "Ci vado" straight from the card: false when signed out, for the page to ask for the sign-in. */
  toggleGoing(eventId: string): boolean {
    return this.engagement.toggleGoing(eventId);
  }

  toggleLike(eventId: string): boolean {
    return this.engagement.toggleLike(eventId);
  }

  isGoing(eventId: string): boolean {
    return this.engagement.isGoing(eventId);
  }

  isLiked(eventId: string): boolean {
    return this.engagement.isLiked(eventId);
  }

  private load(city: CityDto, force = false): void {
    this.error.set(false);
    this.cityEvents
      .load(city, { force })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => this.error.set(true) });
  }

  private async ensurePosition(): Promise<boolean> {
    this.locateMessage.set(null);
    const { ok, notice } = await this.userLocation.ensure();
    this.locateMessage.set(notice);
    return ok;
  }

  private comparator(now: number): (a: NightsListItem, b: NightsListItem) => number {
    switch (this.sort()) {
      case 'distance':
        return (a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) || compareByLiveThenStart(a.event, b.event, now);
      case 'popular':
        return (a, b) =>
          b.event.goingCount - a.event.goingCount ||
          b.event.likesCount - a.event.likesCount ||
          compareByLiveThenStart(a.event, b.event, now);
      default:
        return (a, b) => compareByLiveThenStart(a.event, b.event, now);
    }
  }
}

/** A page's own NightsList: the map's filters or only its days, and the order it opens in. */
export function provideNightsList(options: NightsListOptions): Provider[] {
  return [{ provide: NIGHTS_LIST_OPTIONS, useValue: options }, NightsList];
}

function formatKm(km: number): string {
  return `${String(km).replace('.', ',')} km`;
}
