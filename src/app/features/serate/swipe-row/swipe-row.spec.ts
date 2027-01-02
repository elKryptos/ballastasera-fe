import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { MockInstance } from 'vitest';
import { EventCardDto } from '../../../core/models/event.model';
import { EngagementChange, EventEngagementService } from '../../../core/services/event-engagement.service';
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
  danceStyles: [],
  price: null,
  priceType: 'FREE',
} as unknown as EventCardDto;

describe('SwipeRow', () => {
  let fixture: ComponentFixture<SwipeRow>;
  let opened: number;
  let people: number;
  /** Taps on the row, which opens it. */
  let taps: number;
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
    fixture.componentRef.setInput('event', NIGHT);
    fixture.componentRef.setInput('now', Date.parse('2026-11-28T12:00:00Z'));
    opened = 0;
    going = 0;
    fixture.componentInstance.actionsOpened.subscribe(() => opened++);
    taps = 0;
    fixture.componentInstance.opened.subscribe(() => taps++);
    people = 0;
    fixture.componentInstance.peopleRequested.subscribe(() => people++);
    fixture.componentInstance.goingToggled.subscribe(() => going++);
    fixture.detectChanges();
  });

  afterEach(() => vi.useRealTimers());

  it('wears its venue\'s logo beside the name, the same one bigger once open', () => {
    const logo = () => fixture.nativeElement.querySelector('app-moving-venue-pin') as HTMLElement | null;
    fixture.componentRef.setInput('event', { ...NIGHT, eventType: 'CLUB' });
    fixture.detectChanges();
    expect(logo()?.dataset['kind']).toBe('CLUB');
    expect(logo()?.style.width).toBe('18px');

    fixture.componentRef.setInput('expanded', true);
    fixture.detectChanges();
    expect(logo()?.dataset['kind']).toBe('CLUB');
    expect(logo()?.style.width).toBe('40px');
  });

  it.each([{ eventType: 'CONGRESS' }, { eventType: 'EVENT', venueName: null }])('has no venue logo with %o', (night) => {
    fixture.componentRef.setInput('event', { ...NIGHT, ...night });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-moving-venue-pin')).toBeNull();
  });

  it('opens on a tap after a slide the phone sent no click for', () => {
    pointer('pointerdown', 0);
    pointer('pointermove', 120);
    pointer('pointerup', 120);
    expect(going).toBe(1);

    pointer('pointerdown', 0);
    pointer('pointerup', 0);
    expect(tap()).toBe(true);
    expect(taps).toBe(1);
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
    expect(taps).toBe(0);
    expect(opened).toBe(1);
  });

  const facesZone = () => fixture.nativeElement.querySelector('button[aria-label^="Chi ci va"]') as HTMLButtonElement;

  it('opens «Chi ci va» from the faces, not the night', () => {
    pointer('pointerdown', 0);
    pointer('pointerup', 0);
    facesZone().click();
    expect(facesZone().getAttribute('aria-label')).toBe('Chi ci va: 3 persone');
    expect(people).toBe(1);
    expect(taps).toBe(0);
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

  it('lets the first tap on a button of the open night through right after sliding to Ci vado, the reward still running', () => {
    fixture.componentRef.setInput('expanded', true);
    fixture.detectChanges();
    let shared = 0;
    fixture.componentInstance.shareRequested.subscribe(() => shared++);
    pointer('pointerdown', 0);
    pointer('pointermove', 120);
    pointer('pointerup', 120);
    fixture.componentRef.setInput('going', true);
    fixture.detectChanges();

    // The phone sent no click for the slide; the next press is on Condividi.
    const share = fixture.nativeElement.querySelector('app-night-card [aria-label="Condividi"]') as HTMLButtonElement;
    share.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    share.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(shared).toBe(1);
  });

  it('opens nothing when the browser takes the press over for a scroll before the hold', () => {
    pointer('pointerdown', 0);
    vi.advanceTimersByTime(300);
    pointer('pointercancel', 0);
    vi.runAllTimers();
    expect(opened).toBe(0);
  });
});

describe('SwipeRow, opening in place', () => {
  let changes: Subject<EngagementChange>;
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
    changes = new Subject();
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'evento/:id', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: EventEngagementService, useValue: { changes } },
        { provide: FeatureFlagService, useValue: { isEnabled: (flag: string) => flag === 'dancerProfile' } },
      ],
    });
    fixture = TestBed.createComponent(SwipeRow);
    navigations = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.componentRef.setInput('event', { ...NIGHT, price: 12, priceType: 'PAID', danceStyles: ['Salsa'] });
    fixture.componentRef.setInput('now', Date.parse('2026-11-28T12:00:00Z'));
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
    // The «+1» on who's going, and the button itself jumps.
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

  it('gives Mi piace its own reward, over the ♥ pressed, and ends it when taken back', () => {
    const like = () => host().querySelector('app-go-burst[data-kind="LIKE"][data-part="out"]');
    (host().querySelector('.love-button') as HTMLButtonElement).click();
    fixture.componentRef.setInput('liked', true);
    fixture.detectChanges();
    expect(like()?.querySelectorAll('.fx-note').length).toBeGreaterThan(0);
    expect(host().querySelector('.love-button.go-jump')).not.toBeNull();

    fixture.componentRef.setInput('liked', false);
    fixture.detectChanges();
    expect(like()).toBeNull();
  });

  it('shows a like already there without a reward', () => {
    fixture.componentRef.setInput('liked', true);
    fixture.detectChanges();
    expect(host().querySelector('.mark-like')).not.toBeNull();
    expect(host().querySelector('.mark-leap')).toBeNull();
    expect(host().querySelector('app-go-burst')).toBeNull();
  });

  it.each([
    ['going', 'goingCount', '.mark-going'],
    ['liked', 'likesCount', '.mark-like'],
  ] as const)('makes the mark of %s leap wherever it was said, once, and not again on opening', (input, field, mark) => {
    // Said in the panel: no reward here, the mark leaps all the same.
    changes.next({ eventId: 'e1', field, delta: 1 });
    fixture.componentRef.setInput(input, true);
    fixture.detectChanges();
    expect(host().querySelector(mark + '.mark-leap')).not.toBeNull();
    expect(host().querySelector('app-go-burst')).toBeNull();

    fixture.componentRef.setInput('expanded', true);
    fixture.detectChanges();
    expect(host().querySelectorAll('app-night-card .mark')).toHaveLength(1);
    expect(host().querySelector('.mark-leap')).toBeNull();
  });

  it('makes what was said in the open row leap once more in the closed one, and only then', () => {
    const expand = (value: boolean) => {
      fixture.componentRef.setInput('expanded', value);
      fixture.detectChanges();
    };
    expand(true);
    changes.next({ eventId: 'e1', field: 'likesCount', delta: 1 });
    fixture.componentRef.setInput('liked', true);
    fixture.detectChanges();
    vi.advanceTimersByTime(2000);
    expand(false);
    expect(host().querySelector('.mark-like.mark-leap')).not.toBeNull();

    vi.advanceTimersByTime(2000);
    expand(true);
    expand(false);
    expect(host().querySelector('.mark-leap')).toBeNull();
  });

  it('is simply there again when the backend refuses to take it back', () => {
    changes.next({ eventId: 'e1', field: 'likesCount', delta: -1 });
    changes.next({ eventId: 'e1', field: 'likesCount', delta: 1, undone: true });
    fixture.componentRef.setInput('liked', true);
    fixture.detectChanges();
    expect(host().querySelector('.mark-like')).not.toBeNull();
    expect(host().querySelector('.mark-leap')).toBeNull();
  });

  it("doesn't leap for another night's", () => {
    changes.next({ eventId: 'e2', field: 'likesCount', delta: 1 });
    fixture.componentRef.setInput('liked', true);
    fixture.detectChanges();
    expect(host().querySelector('.mark-leap')).toBeNull();
  });
});
