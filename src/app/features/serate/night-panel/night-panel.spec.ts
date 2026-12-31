import { Type } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { SwipeRow } from '../swipe-row/swipe-row';
import { NightPanel } from './night-panel';

const NIGHT = {
  id: 'e1',
  title: 'Noche Latina',
  startAt: '2026-11-28T22:00:00Z',
  endAt: '2026-11-29T03:00:00Z',
  venueName: 'Café Latino',
  address: 'Via Panfilo Castaldi 8, 20092, Cinisello Balsamo, Lombardy, Italy',
  flyerUrl: null,
  eventType: 'PARTY',
  danceStyles: [],
  goingCount: 0,
  likesCount: 0,
  goingAvatars: [],
  price: null,
  priceType: 'FREE',
} as unknown as EventCardDto;
const NOW = Date.parse('2026-11-28T12:00:00Z');

describe('NightPanel', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FeatureFlagService, useValue: { isEnabled: () => false } },
      ],
    });
  });

  function panel(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(NightPanel);
    const set = (more: Record<string, unknown>) => {
      Object.entries(more).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
      fixture.detectChanges();
    };
    set({ event: NIGHT, now: NOW, ...inputs });
    return {
      set,
      line: () => (fixture.nativeElement as HTMLElement).querySelector('.after-line'),
      el: fixture.nativeElement as HTMLElement,
    };
  }

  it('opens what follows only when just said, and is simply there otherwise', () => {
    const { set, line } = panel({ going: false });
    expect(line()).toBeNull();
    set({ going: true, moves: true });
    expect(line()!.classList).toContain('after-open');

    expect(panel({ going: true }).line()!.classList).not.toContain('after-open');
  });

  it('plays the reward through the count going up, and ends it on another night', () => {
    const { set, el } = panel({ going: false });
    el.querySelector<HTMLButtonElement>('.go-cta')!.click();
    // The same night, one more going: a new object, as CityEventsService.adjustCount leaves it.
    set({ going: true, event: { ...NIGHT, goingCount: 1 } });
    expect(el.querySelector('app-go-burst')).not.toBeNull();
    expect(el.querySelector('app-who-goes .plus-one')).not.toBeNull();

    set({ event: { ...NIGHT, id: 'e2' } });
    expect(el.querySelector('app-go-burst')).toBeNull();
  });

  it("shows the address without its CAP and gives Google the night's own", () => {
    const { el } = panel({});
    expect(el.textContent).toContain('Via Panfilo Castaldi 8, Cinisello Balsamo');
    expect(el.textContent).not.toContain('20092');
    expect(el.querySelector<HTMLAnchorElement>('a[target=_blank]')!.href).toContain('20092');
  });
});

describe('NightPanel, «Cerco partner»', () => {
  // jsdom's <dialog> has no showModal: the open attribute is enough here (as in night-card.spec).
  const { showModal, close } = HTMLDialogElement.prototype;

  beforeEach(() => {
    vi.useFakeTimers();
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.open = false;
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FeatureFlagService, useValue: { isEnabled: (flag: string) => flag === 'social' } },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.assign(HTMLDialogElement.prototype, { showModal, close });
  });

  /** The panel and its night's row beside it, gone to, as in Serate on a desktop; «Cerco partner» confirmed. */
  function confirmed({ answerLate = false } = {}) {
    const make = <T>(type: Type<T>, inputs: Record<string, unknown>) => {
      const fixture = TestBed.createComponent(type);
      Object.entries({ event: NIGHT, now: NOW, going: true, ...inputs }).forEach(([k, v]) => fixture.componentRef.setInput(k, v));
      fixture.detectChanges();
      return fixture;
    };
    const panel = make(NightPanel, {});
    const row = make(SwipeRow, { wide: true });
    const http = TestBed.inject(HttpTestingController);
    // The two of them ask once.
    const asked = http.match((r) => r.method === 'GET');
    expect(asked).toHaveLength(1);
    const answer = () => asked.filter((r) => !r.cancelled).forEach((r) => r.flush({ going: true, lookingForPartner: false }));
    if (!answerLate) answer();
    const refresh = () => [panel, row].forEach((f) => f.detectChanges());
    refresh();
    const el = panel.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('.after-partner')!.click();
    refresh();
    [...el.querySelectorAll('button')].find((b) => /Sì, cerco partner|Accendilo/.test(b.textContent!))!.click();
    refresh();
    return { el, panel, row: row.nativeElement as HTMLElement, http, refresh, answer };
  }

  it('celebrates once its sheet is gone, and marks the row beside it', () => {
    const { el, row, refresh } = confirmed();
    expect(row.querySelector('.mark-partner')).toBeNull();
    expect(el.querySelector('.mark-partner')).toBeNull();

    vi.advanceTimersByTime(300);
    refresh();
    expect(el.querySelector('.mark-partner.mark-leap')).not.toBeNull();
    expect(row.querySelector('.mark-partner.mark-leap')).not.toBeNull();
    expect(row.querySelector('app-go-burst')).toBeNull();
    expect(el.querySelector('.after-partner.go-jump')).not.toBeNull();
    expect(el.querySelector('app-go-burst[data-kind="PARTNER"]')).not.toBeNull();

    vi.advanceTimersByTime(2000);
    refresh();
    expect(el.querySelector('app-go-burst')).toBeNull();
    expect(el.querySelector('.mark-partner')).not.toBeNull();
  });

  it('goes with Ci vado: said again, it is off until the backend says otherwise', () => {
    const { el, panel, refresh } = confirmed();
    vi.advanceTimersByTime(300);
    [false, true].forEach((going) => {
      panel.componentRef.setInput('going', going);
      refresh();
    });
    expect(el.querySelector('.after-partner')?.getAttribute('aria-pressed')).toBe('false');
  });

  it("isn't undone by an answer that left before it was turned on", () => {
    const { el, row, refresh, answer } = confirmed({ answerLate: true });
    answer();
    vi.advanceTimersByTime(300);
    refresh();
    expect(el.querySelector('.mark-partner')).not.toBeNull();
    expect(row.querySelector('.mark-partner')).not.toBeNull();
  });

  it('is there again at once, without leaping, if the backend refuses to turn it off', () => {
    const { el, row, http, refresh } = confirmed();
    http.expectOne((r) => r.method === 'POST').flush(null);
    vi.advanceTimersByTime(3000);
    refresh();
    el.querySelector<HTMLButtonElement>('.after-partner')!.click();
    refresh();
    expect(row.querySelector('.mark-partner')).toBeNull();
    http.expectOne((r) => r.method === 'POST').flush(null, { status: 500, statusText: 'no' });
    refresh();
    [el, row].forEach((where) => {
      expect(where.querySelector('.mark-partner')).not.toBeNull();
      expect(where.querySelector('.mark-partner.mark-leap')).toBeNull();
    });
  });

  it('takes the marks away, with nothing to celebrate, if the backend refuses it', () => {
    const { el, row, http, refresh } = confirmed();
    http.expectOne((r) => r.method === 'POST').flush(null, { status: 500, statusText: 'no' });
    vi.advanceTimersByTime(300);
    refresh();
    expect(el.querySelector('.mark-partner')).toBeNull();
    expect(row.querySelector('.mark-partner')).toBeNull();
    expect(el.querySelector('app-go-burst')).toBeNull();
  });
});
