import { HttpErrorResponse, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { CitiesService } from './cities.service';

const MILANO = { id: 1, name: 'Milano', isActive: true };

describe('CitiesService', () => {
  it('proposes the active cities when those in arrivo fail to load', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([
            (req) =>
              req.url.endsWith('/upcoming')
                ? throwError(() => new HttpErrorResponse({ status: 404 }))
                : of(new HttpResponse({ status: 200, body: [MILANO] })),
          ]),
        ),
      ],
    });
    const cities = TestBed.inject(CitiesService);
    expect(await firstValueFrom(cities.getProposable())).toEqual([MILANO]);
    expect(await firstValueFrom(cities.getUpcomingOrNone())).toEqual([]);
  });
});
