import { CityDto } from '../models/city.model';
import {
  CitySources,
  cityNearby,
  defaultCity,
  namesList,
  parseStoredCityId,
  pickCurrentCity,
  sortByName,
} from './current-city';

function city(id: number, slug: string, latitude: number, longitude: number): CityDto {
  return { id, name: slug, province: '', region: '', country: 'IT', latitude, longitude, slug, isActive: true };
}

const MILANO = city(1, 'milano', 45.4642, 9.19);
const ROMA = city(2, 'roma', 41.9028, 12.4964);
const TORINO = city(3, 'torino', 45.0703, 7.6869);
const OPEN = [ROMA, MILANO, TORINO];

const NOTHING: CitySources = { mapCenter: null, preferredCityId: null, storedCityId: null };

describe('pickCurrentCity', () => {
  it('follows the map when it moved this visit', () => {
    const pick = pickCurrentCity(OPEN, { ...NOTHING, mapCenter: [45.1, 7.7], preferredCityId: 2, storedCityId: 1 });
    expect(pick).toEqual({ city: TORINO, source: 'map', needsChoice: false });
  });

  it("takes the account's city over the browser's", () => {
    const pick = pickCurrentCity(OPEN, { ...NOTHING, preferredCityId: 2, storedCityId: 3 });
    expect(pick).toEqual({ city: ROMA, source: 'account', needsChoice: false });
  });

  it("takes the browser's city when the account has none, or the user is stored from before", () => {
    expect(pickCurrentCity(OPEN, { ...NOTHING, storedCityId: 3 }).city).toBe(TORINO);
    expect(pickCurrentCity(OPEN, { ...NOTHING, preferredCityId: undefined, storedCityId: 3 }).source).toBe('browser');
  });

  it('skips a saved city that is not open anymore', () => {
    const pick = pickCurrentCity(OPEN, { ...NOTHING, preferredCityId: 99, storedCityId: 3 });
    expect(pick.city).toBe(TORINO);
    expect(pickCurrentCity(OPEN, { ...NOTHING, preferredCityId: 99, storedCityId: 98 }).source).toBe('default');
  });

  it('opens on the default city and asks, when nothing says where', () => {
    expect(pickCurrentCity(OPEN, NOTHING)).toEqual({ city: MILANO, source: 'default', needsChoice: true });
  });

  it('never asks with a single open city', () => {
    expect(pickCurrentCity([MILANO], NOTHING)).toEqual({ city: MILANO, source: 'default', needsChoice: false });
  });

  it('has no city without open cities', () => {
    expect(pickCurrentCity([], { ...NOTHING, storedCityId: 1 })).toEqual({
      city: null,
      source: 'default',
      needsChoice: false,
    });
  });
});

describe('defaultCity', () => {
  it('is Milano while open, else the first city', () => {
    expect(defaultCity(OPEN)).toBe(MILANO);
    expect(defaultCity([ROMA, TORINO])).toBe(ROMA);
  });
});

describe('sortByName', () => {
  it('sorts alphabetically, without changing the list it was given', () => {
    expect(sortByName(OPEN).map((one) => one.name)).toEqual(['milano', 'roma', 'torino']);
    expect(OPEN[0]).toBe(ROMA);
  });
});

describe('namesList', () => {
  it('reads as Italian: commas, then "e" before the last', () => {
    expect(namesList(OPEN)).toBe('milano, roma e torino');
    expect(namesList([ROMA])).toBe('roma');
  });

  it('is empty without cities', () => {
    expect(namesList([])).toBe('');
  });
});

describe('cityNearby', () => {
  const MONZA = { lat: 45.58, lng: 9.27 };

  it('finds the open city the visitor is in or near', () => {
    expect(cityNearby(OPEN, [], MONZA)).toEqual({ open: MILANO });
  });

  it('else one "in arrivo" near enough, for its notice', () => {
    expect(cityNearby([ROMA], [MILANO], MONZA)).toEqual({ upcoming: MILANO });
  });

  it('else none: far from every city', () => {
    expect(cityNearby([ROMA], [TORINO], { lat: 40.85, lng: 14.27 })).toBeNull();
  });
});

describe('parseStoredCityId', () => {
  it('reads an id', () => {
    expect(parseStoredCityId('12')).toBe(12);
  });

  it.each([null, '', 'milano', '1.5', '-3', '12abc'])('refuses %s', (raw) => {
    expect(parseStoredCityId(raw)).toBeNull();
  });
});
