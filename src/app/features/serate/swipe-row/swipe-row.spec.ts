import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MockInstance } from 'vitest';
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
  let people: number;
  /** RouterLink's way to the night: navigates whatever preventDefault says, so this is what to watch. */
  let navigations: MockInstance<Router['navigateByUrl']>;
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
        // The dancer profiles on (the faces open «Chi ci va»), social off (no partner mark to ask for).
        { provide: FeatureFlagService, useValue: { isEnabled: (flag: string) => flag === 'dancerProfile' } },
      ],
    });
    fixture = TestBed.createComponent(SwipeRow);
    navigations = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.componentRef.setInput('event', NIGHT);
    fixture.componentRef.setInput('now', Date.parse('2026-11-28T12:00:00Z'));
    opened = 0;
    going = 0;
    fixture.componentInstance.actionsOpened.subscribe(() => opened++);
    people = 0;
    fixture.componentInstance.peopleRequested.subscribe(() => people++);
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
    expect(navigations).toHaveBeenCalledTimes(1);
  });

  it('opens the quick actions on a hold, the finger still down', () => {
    pointer('pointerdown', 0);
    vi.advanceTimersByTime(400);
    expect(opened).toBe(0);
    vi.advanceTimersByTime(200);
    expect(opened).toBe(1);

    // What's left of the press is the menu's: no slide, and the lift's click doesn't even reach the link.
    pointer('pointermove', 120);
    pointer('pointerup', 120);
    expect(going).toBe(0);
    expect(tap()).toBe(false);
    expect(navigations).not.toHaveBeenCalled();
    expect(opened).toBe(1);
  });

  const facesZone = () => fixture.nativeElement.querySelector('button[aria-label^="Chi ci va"]') as HTMLButtonElement;

  it('opens «Chi ci va» from the faces, not the night', () => {
    pointer('pointerdown', 0);
    pointer('pointerup', 0);
    facesZone().click();
    expect(facesZone().getAttribute('aria-label')).toBe('Chi ci va: 3 persone');
    expect(people).toBe(1);
    expect(navigations).not.toHaveBeenCalled();
  });

  it('opens the quick actions, not «Chi ci va», on a hold from the faces', () => {
    pointer('pointerdown', 0);
    vi.advanceTimersByTime(600);
    pointer('pointerup', 0);
    facesZone().click();
    expect(opened).toBe(1);
    expect(people).toBe(0);
  });

  it('stops the sblocco when Ci vado is taken back at once, so the next slide moves the card', () => {
    const fx = () => fixture.nativeElement.querySelector('app-go-burst[data-part="out"]');
    // Said: the page says yes, and the reward runs.
    pointer('pointerdown', 0);
    pointer('pointermove', 120);
    pointer('pointerup', 120);
    fixture.componentRef.setInput('going', true);
    fixture.detectChanges();
    expect(fx()).not.toBeNull();
    expect(card().classList).toContain('fx-go');

    // Taken back mid-reward: it ends there, and the card follows the finger again.
    vi.advanceTimersByTime(300);
    fixture.componentRef.setInput('going', false);
    fixture.detectChanges();
    expect(fx()).toBeNull();
    expect(card().classList).not.toContain('fx-go');
    pointer('pointerdown', 0);
    pointer('pointermove', 60);
    fixture.detectChanges();
    expect(card().style.transform).toContain('translateX(60px)');
  });

  it("gives a concert its colours, its sign by the pill and its own reward", () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.getAttribute('data-kind')).toBeNull();
    expect(host.querySelector('app-special-sign')).toBeNull();

    fixture.componentRef.setInput('event', { ...NIGHT, eventType: 'CONCERT' });
    fixture.detectChanges();
    expect(host.getAttribute('data-kind')).toBe('CONCERT');
    expect(host.querySelector('app-special-sign')).not.toBeNull();

    pointer('pointerdown', 0);
    pointer('pointermove', 120);
    pointer('pointerup', 120);
    fixture.componentRef.setInput('going', true);
    fixture.detectChanges();
    expect(host.querySelector('app-go-burst[data-part="out"]')?.getAttribute('data-kind')).toBe('CONCERT');
    // The beat is the row's pulse in its kind's colours (swipe-row.css); no sblocco shine over it.
    expect(card().classList).toContain('fx-go');
    expect(host.querySelector('.fx-shine')).toBeNull();
  });

  it('lets the first tap on a chip through right after sliding to Ci vado, the reward still running', () => {
    pointer('pointerdown', 0);
    pointer('pointermove', 120);
    pointer('pointerup', 120);
    fixture.componentRef.setInput('going', true);
    fixture.detectChanges();

    // The phone sent no click for the slide; the next press is on Condividi.
    const share = fixture.nativeElement.querySelector('app-going-chips .chip-share') as HTMLButtonElement;
    let tapped = false;
    share.addEventListener('click', () => (tapped = true));
    share.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    share.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(tapped).toBe(true);
  });

  it('opens nothing when the browser takes the press over for a scroll before the hold', () => {
    pointer('pointerdown', 0);
    vi.advanceTimersByTime(300);
    pointer('pointercancel', 0);
    vi.runAllTimers();
    expect(opened).toBe(0);
  });
});
