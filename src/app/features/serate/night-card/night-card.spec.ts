import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventCardDto } from '../../../core/models/event.model';
import { UserDto } from '../../../core/models/user.model';
import { AuthService } from '../../../core/services/auth.service';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { ToastService } from '../../../core/services/toast.service';
import { PartnerMark } from '../../../core/utils/partner-mark';
import { FreshMarks } from '../fresh-marks';
import { NightCard } from './night-card';

const NIGHT = {
  id: 'e1',
  title: 'Salsa Friday',
  venueName: 'Officina Salsa',
  address: 'Via Roma 1, Milano',
  startAt: '2026-11-28T22:00:00Z',
  endAt: null,
  eventType: 'PARTY',
  danceStyles: [],
  goingCount: 1,
  likesCount: 0,
  flyerUrl: null,
} as unknown as EventCardDto;
const ME = { userId: 'u1', displayName: 'Kryptos', avatarUrl: null, showProfilePublic: true } as UserDto;

describe('NightCard, once gone to', () => {
  let fixture: ComponentFixture<NightCard>;
  let toggles: number;
  let toasts: string[];
  /** The backend's answer to the last change. */
  let saved: () => void;
  let refused: (error: unknown) => void;
  const on = signal(false);
  const user = signal<UserDto | null>(ME);

  const element = () => fixture.nativeElement as HTMLElement;
  const partnerButton = () => element().querySelector('.after-partner') as HTMLButtonElement;
  const button = (label: string) =>
    [...element().querySelectorAll('button, a')].find((b) => b.textContent?.trim() === label) as HTMLElement | undefined;
  const confirmOpen = () => element().querySelector('dialog')?.open ?? false;

  beforeEach(() => {
    on.set(false);
    user.set(ME);
    toggles = 0;
    toasts = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: FeatureFlagService, useValue: { isEnabled: () => true } },
        { provide: AuthService, useValue: { currentUser: user } },
        { provide: ToastService, useValue: { show: (message: string) => toasts.push(message) } },
      ],
    });
    fixture = TestBed.createComponent(NightCard);
    const partner: PartnerMark = {
      on: on.asReadonly(),
      saving: signal(false).asReadonly(),
      toggle: (onSaved, onRefused) => {
        saved = () => onSaved?.();
        refused = (error) => onRefused?.(error);
        toggles++;
        on.update((value) => !value);
      },
    };
    const off = signal(false).asReadonly();
    const fresh: FreshMarks = { going: off, like: off, partner: off, partnerShown: off, clear: () => undefined, replay: () => undefined };
    fixture.componentRef.setInput('event', NIGHT);
    fixture.componentRef.setInput('now', Date.parse('2026-11-28T12:00:00Z'));
    fixture.componentRef.setInput('going', true);
    fixture.componentRef.setInput('fresh', fresh);
    fixture.componentRef.setInput('partner', partner);
    fixture.detectChanges();
  });

  // jsdom's <dialog> has no showModal: the open attribute is enough here. On the prototype, as the
  // confirmation's sheet is only made once it's wanted.
  const { showModal, close } = HTMLDialogElement.prototype;
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });
  afterAll(() => Object.assign(HTMLDialogElement.prototype, { showModal, close }));

  it('asks first, every time: nothing is turned on by the button alone', () => {
    partnerButton().click();
    fixture.detectChanges();
    expect(confirmOpen()).toBe(true);
    expect(toggles).toBe(0);
    expect(element().textContent).toContain('Così ti vedono in «Chi ci va»');
  });

  it('turns it on with «Sì, cerco partner»', () => {
    expect(partnerButton().textContent?.trim()).toBe('Cerco partner');
    partnerButton().click();
    fixture.detectChanges();
    button('Sì, cerco partner')!.click();
    fixture.detectChanges();
    expect(partnerButton().textContent?.trim()).toBe('Cerchi partner');
    expect(partnerButton().getAttribute('aria-pressed')).toBe('true');
    expect(toggles).toBe(1);
    expect(on()).toBe(true);
    // Said once it's saved, not at the tap.
    expect(toasts).toEqual([]);
    saved();
    expect(toasts).toEqual(['Cerchi un partner di ballo: ti trova chi va da solo.']);
  });

  it('turns it off at once, without asking', () => {
    on.set(true);
    fixture.detectChanges();
    partnerButton().click();
    fixture.detectChanges();
    expect(confirmOpen()).toBe(false);
    expect(toggles).toBe(1);
    expect(toasts).toEqual([]);
    saved();
    expect(toasts).toEqual(['Non cerchi più un partner di ballo.']);
  });

  it('says so if the backend refuses to turn it on, or off', () => {
    partnerButton().click();
    fixture.detectChanges();
    button('Sì, cerco partner')!.click();
    refused(new HttpErrorResponse({ status: 500 }));
    // Still on in here: the fake mark doesn't put it back, so this turns it off.
    fixture.detectChanges();
    partnerButton().click();
    refused(new HttpErrorResponse({ status: 500 }));
    expect(toasts).toEqual([
      'Non siamo riusciti ad accendere «Cerco partner». Riprova tra poco.',
      'Non siamo riusciti a spegnere «Cerco partner». Riprova tra poco.',
    ]);
  });

  it('leaves a rate limit to the interceptor, which has already said it', () => {
    on.set(true);
    fixture.detectChanges();
    partnerButton().click();
    refused(new HttpErrorResponse({ status: 429, error: { errors: { code: 'RATE_LIMITED' } } }));
    expect(toasts).toEqual([]);
  });

  it('says a private profile hides it, and still lets it be turned on', () => {
    user.set({ ...ME, showProfilePublic: false });
    partnerButton().click();
    fixture.detectChanges();
    expect(element().textContent).toContain('Il tuo profilo è privato');
    expect(button('Vai a Il tuo account')?.getAttribute('href')).toBe('/il-tuo-account');
    button('Accendilo lo stesso')!.click();
    fixture.detectChanges();
    expect(toggles).toBe(1);
  });

  it('leaves Condividi and Invita amici to the page', () => {
    const asked: string[] = [];
    fixture.componentInstance.shareRequested.subscribe(() => asked.push('share'));
    fixture.componentInstance.inviteRequested.subscribe(() => asked.push('invite'));
    (element().querySelector('[aria-label="Condividi"]') as HTMLElement).click();
    (element().querySelector('.after-invite') as HTMLElement).click();
    expect(asked).toEqual(['share', 'invite']);
  });
});
