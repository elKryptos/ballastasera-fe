import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { CityDto } from '../models/city.model';
import { EventCardDto, MapEventsDto } from '../models/event.model';
import { AuthService } from './auth.service';
import { CityEventsService } from './city-events.service';
import { EventsService } from './events.service';

const MILANO = { id: 1, name: 'Milano', latitude: 45.46, longitude: 9.19, slug: 'milano', isActive: true } as CityDto;

function answer(...ids: string[]): MapEventsDto {
  return { events: ids.map((id) => ({ id }) as EventCardDto), truncated: false };
}

describe('CityEventsService', () => {
  let service: CityEventsService;
  let getMapEvents: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    getMapEvents = vi.fn(() => of(answer('a')));
    TestBed.configureTestingModule({
      providers: [
        { provide: EventsService, useValue: { getMapEvents } },
        { provide: AuthService, useValue: { currentUser: () => null } },
      ],
    });
    service = TestBed.inject(CityEventsService);
  });

  afterEach(() => vi.useRealTimers());

  const ids = () => service.entries().get(MILANO.id)?.events.map((event) => event.id);

  it('reuses what it has for a minute, then asks again', () => {
    service.load(MILANO).subscribe();
    vi.advanceTimersByTime(59_000);
    service.load(MILANO).subscribe();
    expect(getMapEvents).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2_000);
    service.load(MILANO).subscribe();
    expect(getMapEvents).toHaveBeenCalledTimes(2);
  });

  it('asks again at once after a night is written, the old copy still shown until the new one is in', () => {
    service.load(MILANO).subscribe();
    vi.advanceTimersByTime(1_000);
    service.invalidate();

    const reply = new Subject<MapEventsDto>();
    getMapEvents.mockReturnValue(reply);
    service.load(MILANO).subscribe();
    expect(getMapEvents).toHaveBeenCalledTimes(2);
    expect(ids()).toEqual(['a']);

    reply.next(answer('a', 'new'));
    reply.complete();
    expect(ids()).toEqual(['a', 'new']);
  });

  it("doesn't let an answer that left before the change replace a newer one", () => {
    const early = new Subject<MapEventsDto>();
    getMapEvents.mockReturnValue(early);
    service.load(MILANO).subscribe();

    vi.advanceTimersByTime(10);
    service.invalidate();
    vi.advanceTimersByTime(10);
    getMapEvents.mockReturnValue(of(answer('a', 'new')));
    service.load(MILANO).subscribe();
    expect(ids()).toEqual(['a', 'new']);

    early.next(answer('a'));
    early.complete();
    expect(ids()).toEqual(['a', 'new']);
    // And it's still the fresh one: no third request.
    service.load(MILANO).subscribe();
    expect(getMapEvents).toHaveBeenCalledTimes(2);
  });
});
