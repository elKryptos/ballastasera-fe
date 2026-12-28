import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { CityEventsService } from '../services/city-events.service';
import { MapViewStateService } from '../services/map-view-state.service';
import { eventCacheInterceptor } from './event-cache.interceptor';

describe('eventCacheInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let invalidate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    invalidate = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([eventCacheInterceptor])),
        provideHttpClientTesting(),
        { provide: CityEventsService, useValue: { invalidate } },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function send(method: 'POST' | 'PATCH' | 'DELETE' | 'GET', path: string, status = 200): void {
    const url = `${environment.apiUrl}${path}`;
    http.request(method, url, { body: {} }).subscribe({ error: () => undefined });
    backend.expectOne({ method, url }).flush({}, { status, statusText: status === 200 ? 'OK' : 'Error' });
  }

  it.each([
    ['POST', '/rest/events'],
    ['POST', '/rest/admin/events'],
    ['PATCH', '/rest/events/42'],
    ['PATCH', '/rest/events/submissions/42'],
    ['PATCH', '/rest/admin/events/42/status'],
    ['PATCH', '/rest/events/42/flyer'],
    ['DELETE', '/rest/events/42/venue'],
    ['DELETE', '/rest/admin/events/42'],
    ['POST', '/rest/event-series'],
    ['POST', '/rest/admin/event-series/7/occurrences'],
    ['PATCH', '/rest/admin/venues/3'],
  ] as const)('makes the lists and the map stale after %s %s', (method, path) => {
    send(method, path);
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(MapViewStateService).stale).toBe(true);
  });

  it.each([
    ['POST', '/rest/admin/venues'],
    ['PATCH', '/rest/admin/venues/3/logo'],
    ['PATCH', '/rest/admin/venues/3/approve'],
  ] as const)('makes only the map stale after %s %s', (method, path) => {
    send(method, path);
    expect(invalidate).not.toHaveBeenCalled();
    expect(TestBed.inject(MapViewStateService).stale).toBe(true);
  });

  it.each([
    ['POST', '/rest/events/42/attendance'],
    ['DELETE', '/rest/events/42/favorite'],
    ['POST', '/rest/events/42/invites/friends'],
    ['GET', '/rest/events'],
    ['GET', '/rest/admin/venues/3'],
    ['POST', '/rest/venues/proposals'],
  ] as const)('leaves them alone after %s %s', (method, path) => {
    send(method, path);
    expect(invalidate).not.toHaveBeenCalled();
    expect(TestBed.inject(MapViewStateService).stale).toBe(false);
  });

  it('leaves them alone when the write fails', () => {
    send('POST', '/rest/events', 400);
    expect(invalidate).not.toHaveBeenCalled();
    expect(TestBed.inject(MapViewStateService).stale).toBe(false);
  });
});
