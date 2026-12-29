import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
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
