import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CityEventsService } from '../services/city-events.service';
import { MapViewStateService } from '../services/map-view-state.service';

/** A write to a night or a series that can change what the lists show: publishing one (an organizer's
 * or the admin's), changing it (a proposed one too, /submissions/{id}), its status, its flyer or its venue, taking it down, a series' nights.
 * Not Ci vado, Mi piace or the invites (attendance, favorite, invites…): the lists patch those in place
 * as they happen (CityEventsService.adjustCount). */
const NIGHT_WRITE = /^\/rest\/(admin\/)?(events|event-series)(\/submissions\/[^/]+|\/[^/]+(\/(status|flyer|venue|occurrences))?)?$/;

/** The admin's writes to a venue: adding one, changing it or its logo, approving it, taking it down. */
const VENUE_WRITE = /^\/rest\/admin\/venues(\/[^/]+(\/(logo|approve))?)?$/;
/** Correcting a venue's address or point moves its nights too: the one venue write the lists see. */
const VENUE_EDIT = /^\/rest\/admin\/venues\/[^/]+$/;

/** Every successful write to a night, wherever it's made, makes the city lists stale
 * (CityEventsService.invalidate): /serate and /lista ask again the next time they open, instead of
 * showing the night's old copy, or none at all, for up to a minute. The map, which is kept alive and
 * otherwise never asks again on its own, does too (MapViewStateService.stale), also after a venue's. */
export const eventCacheInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method === 'GET' || !req.url.startsWith(environment.apiUrl)) return next(req);
  const path = req.url.slice(environment.apiUrl.length).split('?')[0];
  const nightsChange = NIGHT_WRITE.test(path) || VENUE_EDIT.test(path);
  if (!nightsChange && !VENUE_WRITE.test(path)) return next(req);
  const cityEvents = inject(CityEventsService);
  const mapViewState = inject(MapViewStateService);
  return next(req).pipe(
    tap((event) => {
      if (!(event instanceof HttpResponse) || !event.ok) return;
      if (nightsChange) cityEvents.invalidate();
      mapViewState.stale = true;
    }),
  );
};
