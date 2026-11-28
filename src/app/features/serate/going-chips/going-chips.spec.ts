import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventCardDto } from '../../../core/models/event.model';
import { UserDto } from '../../../core/models/user.model';
import { AuthService } from '../../../core/services/auth.service';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { ToastService } from '../../../core/services/toast.service';
import { PartnerMark } from '../../../core/utils/partner-mark';
import { GoingChips } from './going-chips';

const NIGHT = { id: 'e1', title: 'Salsa Friday', venueName: 'Officina Salsa', address: 'Via Roma 1, Milano' } as EventCardDto;
const ME = { userId: 'u1', displayName: 'Kryptos', avatarUrl: null, showProfilePublic: true } as UserDto;

describe('GoingChips, «Cerco qualcuno»', () => {
  let fixture: ComponentFixture<GoingChips>;
  let toggles: number;
  let toasts: string[];
  const on = signal(false);
  const user = signal<UserDto | null>(ME);

  const element = () => fixture.nativeElement as HTMLElement;
  const chip = () => element().querySelector('.chip-partner') as HTMLButtonElement;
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
    fixture = TestBed.createComponent(GoingChips);
    const partner: PartnerMark = {
      on: on.asReadonly(),
      saving: signal(false).asReadonly(),
      toggle: () => {
        toggles++;
        on.update((value) => !value);
      },
    };
    fixture.componentRef.setInput('event', NIGHT);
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

  it('asks first, every time: nothing is turned on by the chip alone', () => {
    chip().click();
    fixture.detectChanges();
    expect(confirmOpen()).toBe(true);
    expect(toggles).toBe(0);
    expect(element().textContent).toContain('Così ti vedono in «Chi ci va»');
  });

  it('turns it on with «Sì, cerco qualcuno»', () => {
    chip().click();
    fixture.detectChanges();
    button('Sì, cerco qualcuno')!.click();
    fixture.detectChanges();
    expect(toggles).toBe(1);
    expect(on()).toBe(true);
    expect(toasts).toEqual(['Cerchi qualcuno: ti trova chi va da solo.']);
  });

  it('turns it off at once, without asking', () => {
    on.set(true);
    fixture.detectChanges();
    chip().click();
    fixture.detectChanges();
    expect(confirmOpen()).toBe(false);
    expect(toggles).toBe(1);
    expect(toasts).toEqual(['Non cerchi più nessuno.']);
  });

  it('says a private profile hides it, and still lets it be turned on', () => {
    user.set({ ...ME, showProfilePublic: false });
    chip().click();
    fixture.detectChanges();
    expect(element().textContent).toContain('Il tuo profilo è privato');
    expect(button('Vai a Il tuo account')?.getAttribute('href')).toBe('/il-tuo-account');
    button('Accendilo lo stesso')!.click();
    fixture.detectChanges();
    expect(toggles).toBe(1);
  });
});
