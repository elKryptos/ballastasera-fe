import { Service, inject, signal } from '@angular/core';
import { Observable, finalize, map, of, shareReplay, tap } from 'rxjs';
import { CityDto } from '../models/city.model';
import { EventCardDto } from '../models/event.model';
import { cityBounds } from '../utils/geo';
import { injectOwnFace, withCountChange } from '../utils/going-faces';
import { EventsService } from './events.service';

/** Coming back to a list within this window reuses what's here instead of asking again — the day and
 * style chips filter it client-side anyway. Past it, what's here still shows at once while it's asked
 * again behind it (the lists read entries(), which keeps the old copy until the new one is in): a night
 * published meanwhile shows up without the visitor reloading the page. */
const CACHE_TTL_MS = 60 * 1000;

export interface CityEvents {
  events: EventCardDto[];
  /** The backend hit its cap (MAP_LIMIT): the latest events may be missing. */
  truncated: boolean;
  /** When it was asked for, not answered: an answer that left before a change (invalidate) is stale. */
  fetchedAt: number;
}

/**
 * Every live or upcoming event of a city, for /lista: one request per city
 * (the backend has no city-only endpoint, so it's the city's box plus its
 * id), fresh for CACHE_TTL_MS or until a night is written (invalidate). A
 * signal store rather than a plain cache so a like on the list (or the map)
 * can patch the counts in place — see adjustCount.
 */
@Service()
export class CityEventsService {
  private readonly eventsService = inject(EventsService);
  private readonly ownFace = injectOwnFace();

  private readonly store = signal<ReadonlyMap<number, CityEvents>>(new Map());
  readonly entries = this.store.asReadonly();
  /** Requests in flight, so two callers asking at once share one. */
  private readonly pending = new Map<number, Observable<CityEvents>>();
  /** What was fetched up to here is stale, however recent (invalidate). */
  private staleBefore = 0;

  load(city: CityDto, { force = false } = {}): Observable<CityEvents> {
    const cached = this.store().get(city.id);
    if (!force && cached && cached.fetchedAt > this.staleBefore && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return of(cached);
    }

    const inFlight = this.pending.get(city.id);
    if (inFlight) return inFlight;

    const askedAt = Date.now();
    const request: Observable<CityEvents> = this.eventsService.getMapEvents(cityBounds(city), city.id).pipe(
      map(({ events, truncated }) => ({ events, truncated, fetchedAt: askedAt })),
      // An answer let go by invalidate, coming in after a newer one, doesn't replace it.
      tap((entry) =>
        this.store.update((store) =>
          (store.get(city.id)?.fetchedAt ?? -1) > askedAt ? store : new Map(store).set(city.id, entry),
        ),
      ),
      finalize(() => {
        if (this.pending.get(city.id) === request) this.pending.delete(city.id);
      }),
      shareReplay(1),
    );
    this.pending.set(city.id, request);
    return request;
  }

  /** A night was published, changed or taken down (eventCacheInterceptor): every city's copy is asked
   * again the next time a page loads it, the one it's on still shown meanwhile. A request in flight is
   * let go too: it may have left before the change. */
  invalidate(): void {
    this.staleBefore = Date.now();
    this.pending.clear();
  }

  /** Optimistic +1/-1 on a cached event's count, the visitor's face with it, wherever it's cached. */
  adjustCount(eventId: string, field: 'likesCount' | 'goingCount', delta: number): void {
    const ownFace = this.ownFace();
    this.store.update((store) => {
      const next = new Map(store);
      for (const [cityId, entry] of store) {
        if (!entry.events.some((event) => event.id === eventId)) continue;
        next.set(cityId, {
          ...entry,
          events: entry.events.map((event) =>
            event.id === eventId ? withCountChange(event, field, delta, ownFace) : event,
          ),
        });
      }
      return next;
    });
  }
}
