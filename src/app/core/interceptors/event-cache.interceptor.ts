import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CityEventsService } from '../services/city-events.service';

/** A write to a night or a series that can change what the lists show: publishing one (an organizer's
 * or the admin's), changing it (a proposed one too, /submissions/{id}), its status, its flyer or its venue, taking it down, a series' nights.
 * Not Ci vado, Mi piace or the invites (attendance, favorite, invites…): the lists patch those in place
 * as they happen (CityEventsService.adjustCount). */
const NIGHT_WRITE = /^\/rest\/(admin\/)?(events|event-series)(\/submissions\/[^/]+|\/[^/]+(\/(status|flyer|venue|occurrences))?)?$/;

/** Every successful write to a night, wherever it's made, makes the city lists stale
 * (CityEventsService.invalidate): /serate and /lista ask again the next time they open, instead of
 * showing the night's old copy, or none at all, for up to a minute. */
export const eventCacheInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method === 'GET' || !req.url.startsWith(environment.apiUrl)) return next(req);
  const path = req.url.slice(environment.apiUrl.length).split('?')[0];
  if (!NIGHT_WRITE.test(path)) return next(req);
  const cityEvents = inject(CityEventsService);
  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse && event.ok) cityEvents.invalidate();
    }),
  );
};
