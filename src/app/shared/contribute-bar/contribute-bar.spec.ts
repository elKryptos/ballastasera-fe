import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { ContributeBar } from './contribute-bar';
import { ContributeBarState } from './contribute-bar-state';

describe('ContributeBar', () => {
  const render = async (on: boolean, cityId: number | null = null) => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: FeatureFlagService, useValue: { isEnabled: () => on } }],
    });
    const fixture = TestBed.createComponent(ContributeBar);
    fixture.componentRef.setInput('cityId', cityId);
    await fixture.whenStable();
    return fixture;
  };

  afterEach(() => vi.unstubAllGlobals());

  it('leads to both forms, the venue one on the city shown', async () => {
    const links = [...(await render(true, 3)).nativeElement.querySelectorAll('a')].map((a: Element) => a.getAttribute('href'));
    expect(links).toEqual(['/le-tue-segnalazioni/nuova', '/le-tue-segnalazioni/locale/nuovo?city=3']);
  });

  it('shows nothing with communitySubmissions off', async () => {
    expect((await render(false)).nativeElement.querySelector('a')).toBeNull();
  });

  it('tells the top bar once it has scrolled away above, and forgets it on the way out', async () => {
    let seen: (entries: Partial<IntersectionObserverEntry>[]) => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: typeof seen) {
          seen = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const fixture = await render(true);
    const state = TestBed.inject(ContributeBarState);

    seen([{ isIntersecting: false, boundingClientRect: { top: 900 } as DOMRectReadOnly }]);
    expect(state.passed()).toBe(false);
    seen([{ isIntersecting: false, boundingClientRect: { top: -80 } as DOMRectReadOnly }]);
    expect(state.passed()).toBe(true);

    fixture.destroy();
    expect(state.passed()).toBe(false);
  });
});
