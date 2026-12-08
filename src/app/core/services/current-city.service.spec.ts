import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CityDto } from '../models/city.model';
import { UserDto } from '../models/user.model';
import { AuthService } from './auth.service';
import { CitiesService } from './cities.service';
import { CurrentCityService, followCurrentCity } from './current-city.service';
import { MapViewStateService } from './map-view-state.service';
import { UsersService } from './users.service';

function city(id: number, slug: string, isActive = true): CityDto {
  return { id, name: slug, province: '', region: '', country: 'IT', latitude: 45, longitude: 9, slug, isActive };
}

const MILANO = city(1, 'milano');
const ROMA = city(2, 'roma');
const KEY = 'ballastasera.city';

describe('CurrentCityService', () => {
  const currentUser = signal<Partial<UserDto> | null>(null);
  let saved: number[];
  let current: CurrentCityService;

  beforeEach(() => {
    localStorage.clear();
    currentUser.set(null);
    saved = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser } },
        { provide: CitiesService, useValue: { getCities: () => of([MILANO, ROMA]) } },
        { provide: MapViewStateService, useValue: { center: null } },
        {
          provide: UsersService,
          useValue: {
            setPreferredCity: (cityId: number) => {
              saved.push(cityId);
              return of(undefined);
            },
          },
        },
      ],
    });
    current = TestBed.inject(CurrentCityService);
  });

  afterEach(() => localStorage.clear());

  const resolved = () => {
    let answer: CityDto | null | undefined;
    current.resolve().subscribe((city) => (answer = city));
    return answer;
  };

  it("picks once per visit: a later choice isn't undone by the next page", () => {
    expect(resolved()).toBe(MILANO);
    expect(current.needsChoice()).toBe(true);
    current.select(ROMA);
    expect(resolved()).toBe(ROMA);
  });

  it("keeps the account's city in the browser too, for after logout", () => {
    currentUser.set({ preferredCityId: 2 });
    expect(resolved()).toBe(ROMA);
    expect(localStorage.getItem(KEY)).toBe('2');
  });

  it('saves a choice in the browser and, signed in, in the account when it changed', () => {
    current.select(ROMA);
    expect(localStorage.getItem(KEY)).toBe('2');
    expect(saved).toEqual([]);

    currentUser.set({ preferredCityId: 2 });
    current.select(ROMA);
    current.select(MILANO);
    expect(saved).toEqual([1]);
  });

  it('ignores a city that is not open yet', () => {
    current.select(city(3, 'torino', false));
    expect(current.city()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("gives a page the open cities and the app's city, and keeps it following", () => {
    const cities = signal<CityDto[]>([]);
    const cityId = signal<number | null>(null);
    let failed = false;
    TestBed.runInInjectionContext(() => followCurrentCity(cities, cityId, () => (failed = true)));
    TestBed.tick();
    expect(cities()).toEqual([MILANO, ROMA]);
    expect(cityId()).toBe(1);

    current.select(ROMA);
    TestBed.tick();
    expect(cityId()).toBe(2);
    expect(failed).toBe(false);
  });

  it('closing "Dove balli?" asked on its own keeps the city on screen and stops asking', () => {
    resolved();
    current.openPicker();
    current.closePicker();
    expect(current.pickerOpen()).toBe(false);
    expect(current.needsChoice()).toBe(false);
    expect(localStorage.getItem(KEY)).toBe('1');
  });

  it('closing it opened from a chip saves nothing', () => {
    localStorage.setItem(KEY, '2');
    resolved();
    current.openPicker();
    current.closePicker();
    expect(localStorage.getItem(KEY)).toBe('2');
    expect(saved).toEqual([]);
  });

  it('a choice closes it', () => {
    resolved();
    current.openPicker();
    current.select(ROMA);
    expect(current.pickerOpen()).toBe(false);
  });

  it("sends the browser's city to an account without one, once signed in", () => {
    localStorage.setItem(KEY, '2');
    currentUser.set({ preferredCityId: null });
    expect(resolved()).toBe(ROMA);
    resolved();
    expect(saved).toEqual([2]);
  });

  it("leaves the account's city alone", () => {
    localStorage.setItem(KEY, '2');
    currentUser.set({ preferredCityId: 1 });
    expect(resolved()).toBe(MILANO);
    expect(saved).toEqual([]);
  });

  it('sends nothing signed out', () => {
    localStorage.setItem(KEY, '2');
    expect(resolved()).toBe(ROMA);
    expect(saved).toEqual([]);
  });

  it('sends nothing for a user stored before the field: /auth/me may still bring one', () => {
    localStorage.setItem(KEY, '2');
    currentUser.set({});
    expect(resolved()).toBe(ROMA);
    expect(saved).toEqual([]);
  });
});
