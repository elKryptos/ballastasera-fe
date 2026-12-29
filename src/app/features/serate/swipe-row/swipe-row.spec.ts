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
    // Capodanno's row, without a button of its own, keeps its sign.
    expect(host.querySelector('.fx-stamp')).not.toBeNull();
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

describe('SwipeRow, Serate v2 (expandable)', () => {
  let fixture: ComponentFixture<SwipeRow>;
  let navigations: MockInstance<Router['navigateByUrl']>;
  let opened: number;
  let going: number;

  const host = () => fixture.nativeElement as HTMLElement;
  const rowLink = () => host().querySelector('a[aria-label]') as HTMLAnchorElement;
  const click = (target: Element, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };
  const setGoing = (value: boolean) => {
    fixture.componentRef.setInput('going', value);
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'evento/:id', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FeatureFlagService, useValue: { isEnabled: (flag: string) => flag === 'dancerProfile' } },
      ],
    });
    fixture = TestBed.createComponent(SwipeRow);
    navigations = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.componentRef.setInput('event', { ...NIGHT, price: 12, priceType: 'PAID', danceStyles: ['Salsa'] });
    fixture.componentRef.setInput('now', Date.parse('2026-11-28T12:00:00Z'));
    fixture.componentRef.setInput('expandable', true);
    opened = 0;
    going = 0;
    fixture.componentInstance.opened.subscribe(() => opened++);
    fixture.componentInstance.goingToggled.subscribe(() => going++);
    fixture.detectChanges();
  });

  afterEach(() => vi.useRealTimers());

  it('opens in place on a tap, and lets a Ctrl or ⌘ click open the night in another tab', () => {
    expect(click(rowLink()).defaultPrevented).toBe(true);
    expect(opened).toBe(1);
    expect(navigations).not.toHaveBeenCalled();
    expect(rowLink().getAttribute('href')).toBe('/evento/e1');

    expect(click(rowLink(), { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(click(rowLink(), { metaKey: true }).defaultPrevented).toBe(false);
    expect(opened).toBe(1);
  });

  it('has its own «Ci vado», ♥ and price closed, and its card open, with no duplicate keyboard actions', () => {
    const goButton = host().querySelector('.go-button') as HTMLButtonElement;
    expect(goButton.textContent).toContain('Ci vado');
    goButton.click();
    expect(going).toBe(1);
    expect(host().querySelector('.love-button')).not.toBeNull();
    expect(host().textContent).toContain('12');
    expect(host().querySelectorAll('.row-action')).toHaveLength(1);
    expect(host().querySelector('app-night-card')).toBeNull();

    fixture.componentRef.setInput('expanded', true);
    fixture.detectChanges();
    expect(host().querySelector('app-night-card')).not.toBeNull();
    expect(host().querySelector('.go-button')).toBeNull();
  });

  it('plays the reward once, from the button, and ends it when the row opens or closes meanwhile', () => {
    (host().querySelector('.go-button') as HTMLButtonElement).click();
    setGoing(true);
    expect(host().querySelector('app-go-burst')).not.toBeNull();
    expect(host().querySelector('.go-button')?.textContent).toContain('Ci vai');
    // No sign over the button: the button itself jumps.
    expect(host().querySelector('.fx-stamp')).toBeNull();
    // The «+1» on who's going, not over the row.
    expect(host().querySelector('.fx-plus')).toBeNull();
    expect(host().querySelectorAll('app-who-goes .plus-one').length).toBe(1);
    expect(host().querySelector('.go-button.go-jump')).not.toBeNull();

    fixture.componentRef.setInput('expanded', true);
    fixture.detectChanges();
    expect(host().querySelector('app-go-burst')).toBeNull();

    // Open and closed again, already going: nothing plays again.
    fixture.componentRef.setInput('expanded', false);
    fixture.detectChanges();
    vi.runAllTimers();
    fixture.detectChanges();
    expect(host().querySelector('app-go-burst')).toBeNull();
  });
});
