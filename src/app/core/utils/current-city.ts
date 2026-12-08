import { CityDto } from '../models/city.model';
import { CITY_AREA_KM, GeoPoint, nearestCity } from './geo';

/** The city the app opens on when the visitor never picked one (citta-plan.md C4). The only place
 * that names it: "Dove balli?" closed without a choice keeps this one. */
const DEFAULT_CITY_SLUG = 'milano';

/** Where the current city came from, in the order they're tried (citta-plan.md C3). */
export type CitySource = 'map' | 'account' | 'browser' | 'default';

export interface CityPick {
  city: CityDto | null;
  source: CitySource;
  /** Nothing said where the visitor dances: "Dove balli?" should ask. Never with one open city. */
  needsChoice: boolean;
}

export interface CitySources {
  /** Where the map was looking this visit (MapViewStateService), if it moved. */
  mapCenter: [number, number] | null;
  /** The signed-in user's choice (UserDto.preferredCityId); missing from a user stored before it. */
  preferredCityId: number | null | undefined;
  /** The browser's choice (localStorage), see parseStoredCityId. */
  storedCityId: number | null;
}

/**
 * The city the app opens on, among the open ones: the map's view this visit, else the account's,
 * else the browser's, else the default one — asking only then, and only with more than one open
 * city. A saved city that isn't open anymore (closed by the admin) is skipped.
 */
export function pickCurrentCity(cities: CityDto[], sources: CitySources): CityPick {
  if (!cities.length) return { city: null, source: 'default', needsChoice: false };

  if (sources.mapCenter) {
    const [lat, lng] = sources.mapCenter;
    const near = nearestCity(cities, { lat, lng }, Infinity);
    if (near) return { city: near, source: 'map', needsChoice: false };
  }
  const account = findCity(cities, sources.preferredCityId);
  if (account) return { city: account, source: 'account', needsChoice: false };
  const browser = findCity(cities, sources.storedCityId);
  if (browser) return { city: browser, source: 'browser', needsChoice: false };

  return { city: defaultCity(cities), source: 'default', needsChoice: cities.length > 1 };
}

/** The default city if it's open, else the first one. */
export function defaultCity(cities: CityDto[]): CityDto {
  return cities.find((city) => city.slug === DEFAULT_CITY_SLUG) ?? cities[0];
}

/** In alphabetical order, as an Italian reads them: "Dove balli?"'s open cities. */
export function sortByName(cities: CityDto[]): CityDto[] {
  return [...cities].sort((a, b) => a.name.localeCompare(b.name, 'it'));
}

/** "Bari, Roma e Torino": the cities "in arrivo" as one line of "Dove balli?" (citta-plan.md C6). */
export function namesList(cities: CityDto[]): string {
  return new Intl.ListFormat('it', { type: 'conjunction' }).format(sortByName(cities).map((city) => city.name));
}

/** What "Usa la mia posizione" found: an open city near enough to be the visitor's, else one "in arrivo"
 * near enough for its notice (citta-plan.md C6), else none. */
export type CityNearby = { open: CityDto } | { upcoming: CityDto } | null;

/** Near enough is CITY_AREA_KM, a city's own reach (its province), for both kinds. */
export function cityNearby(open: CityDto[], upcoming: CityDto[], point: GeoPoint): CityNearby {
  const near = nearestCity(open, point, CITY_AREA_KM);
  if (near) return { open: near };
  const soon = nearestCity(upcoming, point, CITY_AREA_KM);
  return soon ? { upcoming: soon } : null;
}

/** The id kept in localStorage, or null for anything else (missing, edited by hand). */
export function parseStoredCityId(raw: string | null): number | null {
  if (raw === null || !/^\d+$/.test(raw)) return null;
  return Number(raw);
}

function findCity(cities: CityDto[], id: number | null | undefined): CityDto | undefined {
  return id == null ? undefined : cities.find((city) => city.id === id);
}
