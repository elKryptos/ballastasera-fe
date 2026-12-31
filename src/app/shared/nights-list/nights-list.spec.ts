import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EventCardDto } from '../../core/models/event.model';
import { CitiesService } from '../../core/services/cities.service';
import { CityEventsService } from '../../core/services/city-events.service';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { NightsList, provideNightsList } from './nights-list';

/** A local time in these days, as an ISO string. */
const at = (month: number, day: number, hour: number) => new Date(2026, month, day, hour).toISOString();

const night = (id: string, startAt: string, more: Partial<EventCardDto> = {}) =>
  ({ id, title: id, startAt, endAt: null, eventType: 'CLUB', danceStyles: [], goingCount: 0, likesCount: 0, ...more }) as unknown as EventCardDto;

describe('NightsList', () => {
  const entries = signal(new Map<number, { events: EventCardDto[] }>());
  let going: string[];

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 10, 30, 18) });
    going = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideNightsList({ mapFilters: false, sort: 'popular', allDays: true }),
        { provide: FeatureFlagService, useValue: { isEnabled: () => false } },
        { provide: CitiesService, useValue: { getCities: () => of([{ id: 1, slug: 'milano', name: 'Milano', latitude: 45.46, longitude: 9.19 }]) } },
        { provide: CityEventsService, useValue: { entries, load: () => of(null) } },
        {
          provide: EventEngagementService,
          useValue: { syncAllLikes: () => undefined, syncAllGoing: () => undefined, isGoing: (id: string) => going.includes(id) },
        },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  function listOf(...events: EventCardDto[]): NightsList {
    entries.set(new Map([[1, { events }]]));
    return TestBed.inject(NightsList);
  }

  const shown = (list: NightsList) => list.groups().map((group) => group.items.map((item) => item.event.id));

  it('groups the nights by day, earliest day first, each the most popular first', () => {
    const list = listOf(
      night('late', at(11, 2, 22)),
      night('quiet', at(10, 30, 21)),
      night('full', at(10, 30, 23), { goingCount: 5 }),
      // Past midnight: still that evening's.
      night('after', at(11, 1, 1), { goingCount: 2 }),
    );
    expect(shown(list)).toEqual([['full', 'after', 'quiet'], ['late']]);
    expect(list.groups()[0].heading).toMatch(/^Stasera/);
    expect(list.lastNight()).toBe(list.groups()[1].night);
  });

  it("leaves a night where it was when a Ci vado moves its count", () => {
    const [a, b] = [night('a', at(10, 30, 21), { goingCount: 1 }), night('b', at(10, 30, 22))];
    const list = listOf(a, b);
    expect(shown(list)).toEqual([['a', 'b']]);
    entries.set(new Map([[1, { events: [a, { ...b, goingCount: 9 }] }]]));
    expect(shown(list)).toEqual([['a', 'b']]);
    expect(list.groups()[0].items[1].event.goingCount).toBe(9);
  });

  it('puts a congress on since yesterday under tonight', () => {
    const list = listOf(night('congress', at(10, 29, 18), { eventType: 'CONGRESS', endAt: at(11, 2, 23) }), night('club', at(10, 30, 22)));
    expect(list.groups()).toHaveLength(1);
  });

  it('knows the soonest night one goes to', () => {
    going = ['second', 'third'];
    const list = listOf(night('third', at(11, 3, 22)), night('first', at(10, 30, 22)), night('second', at(11, 2, 22)));
    expect(list.nextGoing()?.id).toBe('second');
  });
});
