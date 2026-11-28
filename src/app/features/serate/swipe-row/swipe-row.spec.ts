import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventCardDto } from '../../../core/models/event.model';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { SwipeRow } from './swipe-row';

const NIGHT = {
  id: 'e1',
  title: 'Noche Latina',
  startAt: '2026-11-28T22:00:00Z',
  endAt: '2026-11-29T03:00:00Z',
  venueName: 'Café Latino',
  address: 'Via Roma 1, 20100 Milano',
  flyerUrl: null,
  eventType: 'PARTY',
  goingCount: 3,
  likesCount: 0,
  goingAvatars: ['https://example.com/a.jpg'],
  price: null,
  priceType: 'FREE',
} as unknown as EventCardDto;

describe('SwipeRow', () => {
  let fixture: ComponentFixture<SwipeRow>;
  let opened: number;
  let going: number;

  const card = () => fixture.nativeElement.querySelector('article') as HTMLElement;
  const link = () => fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
  const pointer = (type: string, clientX = 0) => card().dispatchEvent(new MouseEvent(type, { clientX, bubbles: true }));
  /** The click a tap ends with: whether the row let it through to the link (and on, past the card). */
  const tap = () => {
    let reached = false;
    const seen = () => (reached = true);
    fixture.nativeElement.addEventListener('click', seen);
    link().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fixture.nativeElement.removeEventListener('click', seen);
    return reached;
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'evento/:id', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FeatureFlagService, useValue: { isEnabled: () => false } },
      ],
    });
    fixture = TestBed.createComponent(SwipeRow);
    fixture.componentRef.setInput('event', NIGHT);
    fixture.componentRef.setInput('now', Date.parse('2026-11-28T12:00:00Z'));
    opened = 0;
    going = 0;
    fixture.componentInstance.actionsOpened.subscribe(() => opened++);
    fixture.componentInstance.goingToggled.subscribe(() => going++);
    fixture.detectChanges();
  });

  afterEach(() => vi.useRealTimers());

  it('opens the night on a tap after a slide the phone sent no click for', () => {
    pointer('pointerdown', 0);
    pointer('pointermove', 120);
    pointer('pointerup', 120);
    expect(going).toBe(1);

    pointer('pointerdown', 0);
    pointer('pointerup', 0);
    expect(tap()).toBe(true);
  });

  it('opens the quick actions once the finger lifts from a hold, not under it', () => {
    pointer('pointerdown', 0);
    vi.advanceTimersByTime(600);
    expect(opened).toBe(0);

    pointer('pointerup', 0);
    // The lift's own click isn't a tap on the night.
    expect(tap()).toBe(false);
    expect(opened).toBe(0);
    vi.runAllTimers();
    expect(opened).toBe(1);
  });

  it('opens nothing when the browser takes a hold over for a scroll', () => {
    pointer('pointerdown', 0);
    vi.advanceTimersByTime(600);
    pointer('pointercancel', 0);
    vi.runAllTimers();
    expect(opened).toBe(0);
  });
});
