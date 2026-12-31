import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EventCardDto } from '../../core/models/event.model';
import { AuthService } from '../../core/services/auth.service';
import { CitiesService } from '../../core/services/cities.service';
import { CityEventsService } from '../../core/services/city-events.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import { NightRows } from '../serate/night-rows';
import { pendingNight } from '../serate/pending-night';
import { Holidays } from './holidays';

const night = (id: string, startAt: string) =>
  ({
    id,
    slug: id,
    title: `Serata ${id}`,
    startAt,
    endAt: null,
    venueName: 'Ahynama Club',
    address: 'Via Tiepolo 20, 20054, Segrate, Lombardy, Italy',
    flyerUrl: null,
    eventType: 'CLUB',
    danceStyles: [],
    goingCount: 2,
    likesCount: 0,
    goingAvatars: [],
    price: 20,
    currency: '€',
  }) as unknown as EventCardDto;

describe('Holidays', () => {
  let fixture: ComponentFixture<Holidays>;
  let structured: unknown[];
  const el = () => fixture.nativeElement as HTMLElement;
  const rows = () => [...el().querySelectorAll<HTMLElement>('app-swipe-row')];
  const tap = (row: HTMLElement) => {
    row.querySelector<HTMLAnchorElement>('a[href^="/evento/"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse('2026-12-30T12:00:00Z') });
    // jsdom has none.
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    structured = [];
    const events = [
      night('befana', '2027-01-05T21:00:00Z'),
      night('b', '2026-12-31T22:00:00Z'),
      night('a', '2026-12-31T21:00:00Z'),
      night('spring', '2027-03-05T21:00:00Z'),
    ];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FeatureFlagService, useValue: { isEnabled: () => false } },
        { provide: CitiesService, useValue: { getCities: () => of([{ id: 1, slug: 'milano', name: 'Milano' }]) } },
        { provide: CityEventsService, useValue: { entries: signal(new Map([[1, { events }]])), load: () => of(null), adjustCount: () => undefined } },
        { provide: SeoService, useValue: { set: () => undefined, setStructuredData: (data: unknown) => structured.push(data) } },
      ],
    });
    fixture = TestBed.createComponent(Holidays);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("lists the 31st first, then the other nights of the holidays, each a link to its page for Google", () => {
    expect(rows().map((row) => row.querySelector('a')!.getAttribute('href'))).toEqual(['/evento/a', '/evento/b', '/evento/befana']);
    expect(rows()[0].querySelector('a')!.textContent).toBe('Serata a');
    expect(el().querySelector('h1')!.textContent).toContain('Capodanno latino a Milano 2027');
    expect(el().querySelector('h2')!.textContent).toMatch(/La notte del 31 dicembre\s*2 serate/);
    expect(el().querySelector('h3')!.textContent).toMatch(/Martedì\s*5 gennaio\s*1 serata/);
    expect(structured).toHaveLength(1);
  });

  it('opens the rows in place, one at a time, as /serate', () => {
    expect(el().querySelector('app-night-card')).toBeNull();
    tap(rows()[0]);
    expect(rows()[0].querySelector('app-night-card')).not.toBeNull();
    tap(rows()[2]);
    expect(rows()[0].querySelector('app-night-card')).toBeNull();
    expect(rows()[2].querySelector('app-night-card')).not.toBeNull();
  });

  it('shows the night picked in the panel beside the list, on a wide page', () => {
    fixture.debugElement.injector.get(NightRows).wide.set(true);
    fixture.detectChanges();
    const title = () => el().querySelector('app-night-panel h2')?.textContent;
    expect(title()).toBe('Serata a');
    tap(rows()[2]);
    expect(title()).toBe('Serata befana');
    expect(rows()[2].querySelector('app-night-card')).toBeNull();
  });

  it('asks to sign in for a Ci vado signed out, saying for which night', () => {
    rows()[1].querySelector<HTMLButtonElement>('.go-button')!.click();
    fixture.detectChanges();
    expect(el().querySelector('app-auth-modal')!.textContent).toContain('Serata b');
  });
});

describe('Holidays, come back to', () => {
  const entries = signal(new Map<number, { events: EventCardDto[] }>());
  const nightsIn = () => entries.set(new Map([[1, { events: [night('a', '2026-12-31T21:00:00Z')] }]]));
  const open = () => {
    const fixture = TestBed.createComponent(Holidays);
    fixture.detectChanges();
    return fixture;
  };

  // jsdom's <dialog> has no showModal: the open attribute is enough here (as in night-card.spec).
  const { showModal, close } = HTMLDialogElement.prototype;

  beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse('2026-12-30T12:00:00Z') });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    entries.set(new Map());
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FeatureFlagService, useValue: { isEnabled: () => true } },
        { provide: AuthService, useValue: { isAuthenticated: signal(true), currentUser: signal({ userId: 'u1', displayName: 'Kryptos' }) } },
        { provide: CitiesService, useValue: { getCities: () => of([{ id: 1, slug: 'milano', name: 'Milano' }]) } },
        { provide: CityEventsService, useValue: { entries, load: () => of(null), adjustCount: () => undefined } },
        { provide: SeoService, useValue: { set: () => undefined, setStructuredData: () => undefined } },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    history.replaceState(null, '');
    sessionStorage.clear();
    Object.assign(HTMLDialogElement.prototype, { showModal, close });
  });

  it("from someone's page: «Chi ci va» opens again, once its night is in", () => {
    history.replaceState({ attendeesOf: 'a' }, '');
    const fixture = open();
    const { people } = fixture.debugElement.injector.get(NightRows);
    expect(people.open()).toBe(false);
    nightsIn();
    fixture.detectChanges();
    expect(people.open()).toBe(true);
    expect(people.night()?.id).toBe('a');
  });

  it('from signing in for a Ci vado: said now, and a toast says so', () => {
    pendingNight.keep({ kind: 'going', eventId: 'a', title: 'Serata a' });
    nightsIn();
    open();
    const http = TestBed.inject(HttpTestingController);
    http.match((r) => r.method === 'GET' && r.url.includes('/a/')).forEach((r) => r.flush(false));
    expect(http.expectOne((r) => r.method === 'POST').request.url).toContain('/a/');
    expect(TestBed.inject(ToastService).current()?.message).toBe('Fatto: vai a «Serata a».');
  });
});
