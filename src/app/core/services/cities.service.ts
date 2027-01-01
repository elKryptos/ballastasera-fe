import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CityDto } from '../models/city.model';
import { Observable, RetryConfig, catchError, combineLatest, map, of, retry, shareReplay, throwError, timer } from 'rxjs';
import { endpoints } from '../api/endpoints';
import { publicApi } from '../interceptors/auth.interceptor';

/** Again only for no answer (status 0) or the server's own failure (5xx): a 4xx would fail the same way. */
const TRANSIENT_RETRY: RetryConfig = {
  count: 2,
  delay: (error: unknown) =>
    error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500) ? timer(1000) : throwError(() => error),
};

@Service()
export class CitiesService {
  private readonly http = inject(HttpClient);

  /** Asked once per visit and shared: the map, the list and the admin forms
   * all need it, and the active cities don't change while someone browses.
   * A dropped connection or a busy server is tried again twice, a second
   * apart, before it counts as failed: every page waits on this one. A failed
   * request isn't kept (shareReplay resets on error), so the next caller
   * retries. */
  private readonly cities$ = this.http
    .get<CityDto[]>(`${environment.apiUrl}${endpoints.cities.list}`, { context: publicApi() })
    .pipe(retry(TRANSIENT_RETRY), shareReplay(1));

  /** The cities "in arrivo" (citta-plan.md C6), for "Dove balli?". Same caching as getCities. */
  private readonly upcoming$ = this.http
    .get<CityDto[]>(`${environment.apiUrl}${endpoints.cities.upcoming}`, { context: publicApi() })
    .pipe(retry(TRANSIENT_RETRY), shareReplay(1));

  getCities(): Observable<CityDto[]> {
    return this.cities$;
  }

  getUpcoming(): Observable<CityDto[]> {
    return this.upcoming$;
  }

  /** Those in arrivo for a notice that can do without them: none when they fail to load. */
  getUpcomingOrNone(): Observable<CityDto[]> {
    return this.upcoming$.pipe(catchError(() => of<CityDto[]>([])));
  }

  /** Where a night can be proposed (D21): the active cities first, then those in arrivo, each by name as the
   * backend sends them. One in arrivo keeps its nights waiting until the admin opens it, and they tell it's
   * time to. Those in arrivo failing to load leaves the active ones: the forms work on. */
  getProposable(): Observable<CityDto[]> {
    return combineLatest([this.cities$, this.getUpcomingOrNone()]).pipe(
      map(([active, upcoming]) => [...active, ...upcoming]),
    );
  }
}
