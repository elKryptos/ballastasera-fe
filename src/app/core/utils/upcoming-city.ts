import { CityDto } from '../models/city.model';

/** A city as the «Segnala» forms list it: one in arrivo says so (D21), so it isn't taken for an open one. */
export function cityChoiceLabel(city: CityDto): string {
  return city.isActive ? city.name : `${city.name} · in arrivo`;
}

/** The city picked, when it's one in arrivo: what's sent there waits until it opens. */
export function upcomingCityOf(cities: readonly CityDto[], id: number | '' | null): CityDto | null {
  return cities.find((city) => city.id === id && !city.isActive) ?? null;
}
