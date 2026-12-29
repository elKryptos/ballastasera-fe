import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { NextNight } from './next-night';

const NIGHT = {
  id: 'e1',
  title: 'Noche Latina',
  startAt: '2026-11-28T22:00:00Z',
  flyerUrl: null,
} as unknown as EventCardDto;
const NOW = Date.parse('2026-11-28T12:00:00Z');

describe('NextNight', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: FeatureFlagService,
          useValue: { isEnabled: (flag: string) => flag === 'social' },
        },
      ],
    });
  });

  function show(compact: boolean) {
    const fixture = TestBed.createComponent(NextNight);
    fixture.componentRef.setInput('event', NIGHT);
    fixture.componentRef.setInput('now', NOW);
    fixture.componentRef.setInput('compact', compact);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('asks who else is going on a phone', () => {
    expect(show(false).textContent).toContain('Noche Latina');
    TestBed.inject(HttpTestingController).expectOne((request) => request.url.includes('e1'));
  });

  it('asks for no friends compact, where they do not show', () => {
    expect(show(true).textContent).toContain('Noche Latina');
    TestBed.inject(HttpTestingController).expectNone(() => true);
  });
});
