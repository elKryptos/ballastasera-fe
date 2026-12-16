import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { ContributeBar } from './contribute-bar';

describe('ContributeBar', () => {
  const render = async (on: boolean, cityId: number | null = null) => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: FeatureFlagService, useValue: { isEnabled: () => on } }],
    });
    const fixture = TestBed.createComponent(ContributeBar);
    fixture.componentRef.setInput('cityId', cityId);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('leads to both forms, the venue one on the city shown', async () => {
    const links = [...(await render(true, 3)).querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/le-tue-segnalazioni/nuova', '/le-tue-segnalazioni/locale/nuovo?city=3']);
  });

  it('shows nothing with communitySubmissions off', async () => {
    expect((await render(false)).querySelector('a')).toBeNull();
  });
});
