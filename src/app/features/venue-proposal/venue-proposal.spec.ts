import { HttpErrorResponse } from '@angular/common/http';
import { ElementRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Navigation, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CityDto } from '../../core/models/city.model';
import { VenueDetailDto } from '../../core/models/venue.model';
import { SIGNED_IN_LANDING } from '../../core/routing/signed-in-landing';
import { AuthService } from '../../core/services/auth.service';
import { CitiesService } from '../../core/services/cities.service';
import { ToastService } from '../../core/services/toast.service';
import { VenuesService } from '../../core/services/venues.service';
import { EVENT_MANAGEMENT_CONTEXT } from '../event-management/event-management.context';
import { VenueProposal } from './venue-proposal';

const CITIES = [{ id: 1, name: 'Milano' }, { id: 2, name: 'Bergamo' }] as CityDto[];
const DRAFT_KEY = 'ballastasera.venue-proposal-draft';

/** Its protected side, as the template reaches it. */
type Page = VenueProposal & {
  send(): void;
  signInOpen: () => boolean;
  signInOpenChanged(open: boolean): void;
  existing: () => string | null;
  sending: { error: () => string | null };
  ready: () => boolean;
  loadError: () => string | null;
  changed: () => boolean;
  discard(): void;
};

describe('VenueProposal', () => {
  const signedIn = signal(false);
  const propose = vi.fn();
  const updateProposal = vi.fn();
  const getMyProposals = vi.fn();
  let navigate: ReturnType<typeof vi.spyOn>;

  const open = (query: Record<string, string> = {}, params: Record<string, string> = {}, info?: typeof SIGNED_IN_LANDING): Page => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ElementRef, useValue: new ElementRef(document.createElement('div')) },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query), paramMap: convertToParamMap(params) } } },
        { provide: EVENT_MANAGEMENT_CONTEXT, useValue: { basePath: '/le-tue-segnalazioni', back: { url: '/', label: 'Serate' } } },
        { provide: AuthService, useValue: { isAuthenticated: signedIn } },
        { provide: CitiesService, useValue: { getProposable: () => of(CITIES) } },
        { provide: VenuesService, useValue: { propose, updateProposal, getMyProposals } },
      ],
    });
    const router = TestBed.inject(Router);
    navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'currentNavigation').mockReturnValue({ extras: { info } } as Navigation);
    return TestBed.runInInjectionContext(() => new VenueProposal()) as Page;
  };

  const fill = (page: Page) =>
    page.form.patchValue({ type: 'SCHOOL', name: ' Salsa Academy ', cityId: 1, address: 'Via Roma 1', instagram: '@salsa_academy' });

  beforeEach(() => {
    signedIn.set(false);
    propose.mockReset();
    updateProposal.mockReset();
    sessionStorage.clear();
  });

  it('takes its kind and its city from the link', () => {
    const page = open({ type: 'school', city: '2' });
    expect(page.form.controls.type.value).toBe('SCHOOL');
    expect(page.form.controls.cityId.value).toBe(2);
  });

  it('ignores a kind it does not offer', () => {
    expect(open({ type: 'other' }).form.controls.type.value).toBe('');
  });

  it('sends nothing while something is missing', () => {
    signedIn.set(true);
    const page = open();
    page.send();
    expect(propose).not.toHaveBeenCalled();
  });

  it('asks for Google only when sent signed out, keeping the venue meanwhile (D19)', () => {
    const page = open();
    fill(page);
    page.send();
    expect(propose).not.toHaveBeenCalled();
    expect(page.signInOpen()).toBe(true);
    expect(sessionStorage.getItem(DRAFT_KEY)).not.toBeNull();

    page.signInOpenChanged(false);
    expect(sessionStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('sends the kept venue once back signed in, and lands on the proposed venues', () => {
    const signedOut = open();
    fill(signedOut);
    signedOut.send();
    TestBed.resetTestingModule();

    signedIn.set(true);
    propose.mockReturnValue(of({ venue: { id: 'v9', name: 'Salsa Academy' } as VenueDetailDto, created: true }));
    open({}, {}, SIGNED_IN_LANDING);
    expect(propose).toHaveBeenCalledWith({
      cityId: 1,
      name: 'Salsa Academy',
      type: 'SCHOOL',
      address: 'Via Roma 1',
      latitude: null,
      longitude: null,
      instagram: 'salsa_academy',
    });
    expect(navigate).toHaveBeenCalledWith(['/le-tue-segnalazioni'], { queryParams: { vista: 'locali' }, replaceUrl: true });
    expect(sessionStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('only fills in the kept venue when opened later, signed in or not', () => {
    for (const later of [false, true]) {
      signedIn.set(false);
      const signedOut = open();
      fill(signedOut);
      signedOut.send();
      TestBed.resetTestingModule();

      signedIn.set(later);
      const page = open();
      expect(page.form.controls.address.value).toBe('Via Roma 1');
      expect(page.signInOpen()).toBe(false);
      expect(TestBed.inject(ToastService).current()?.message).toContain('Abbiamo ripreso il locale');
      TestBed.resetTestingModule();
    }
    expect(propose).not.toHaveBeenCalled();
  });

  it('says when the venue was already proposed, since the list may not show it', () => {
    signedIn.set(true);
    propose.mockReturnValue(of({ venue: { id: 'v9', name: 'Salsa Academy' } as VenueDetailDto, created: false }));
    const page = open();
    fill(page);
    page.send();
    expect(TestBed.inject(ToastService).current()?.message).toContain('era già stato segnalato');
  });

  it('corrects a waiting venue, its city kept, and lands on the proposed venues', () => {
    signedIn.set(true);
    const waiting = {
      id: 'v1', name: 'Salsa Academy', type: 'SCHOOL', cityId: 2, address: 'Via Roma 1', latitude: 45.1, longitude: 9.1,
      instagram: null, status: 'PENDING',
    } as VenueDetailDto;
    getMyProposals.mockReturnValue(of([waiting]));
    updateProposal.mockReturnValue(of(waiting));
    const page = open({}, { venueId: 'v1' });
    expect(page.ready()).toBe(true);
    page.form.patchValue({ latitude: 45.2, longitude: 9.2 });
    page.send();
    expect(propose).not.toHaveBeenCalled();
    expect(updateProposal).toHaveBeenCalledWith('v1', {
      cityId: 2, name: 'Salsa Academy', type: 'SCHOOL', address: 'Via Roma 1', latitude: 45.2, longitude: 9.2, instagram: null,
    });
    expect(navigate).toHaveBeenCalledWith(['/le-tue-segnalazioni'], { queryParams: { vista: 'locali' }, replaceUrl: true });
  });

  it('says what changed on a waiting venue, and «Annulla» puts it back, its point too', () => {
    signedIn.set(true);
    getMyProposals.mockReturnValue(of([{
      id: 'v1', name: 'Salsa Academy', type: 'SCHOOL', cityId: 2, address: 'Via Roma 1', latitude: 45.1, longitude: 9.1,
      instagram: null, status: 'PENDING',
    } as VenueDetailDto]));
    const page = open({}, { venueId: 'v1' });
    const before = page.form.getRawValue();
    expect(page.changed()).toBe(false);

    // Emptied, the autocomplete writes null.
    page.form.controls.address.setValue(null as unknown as string);
    page.form.patchValue({ latitude: null, longitude: null, name: '' });
    page.send();
    expect(updateProposal).not.toHaveBeenCalled();
    expect(page.changed()).toBe(true);

    page.discard();
    expect(page.changed()).toBe(false);
    expect(page.form.getRawValue()).toEqual(before);
    expect(page.form.controls.cityId.disabled).toBe(true);
    expect(page.form.touched).toBe(false);
  });

  it('asks for the city once its list is closed without one, with Esc too, until it has it', async () => {
    open();
    const fixture = TestBed.createComponent(VenueProposal);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const alerts = () => [...root.querySelectorAll('[role=alert]')].map((one) => one.textContent?.trim());
    // Another field first, as it's filled in: the form's first touch would refresh the page by itself.
    root.querySelector<HTMLButtonElement>('[role=radio]')!.click();
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('#proposal-city')!.click();
    await fixture.whenStable();
    expect(alerts()).toEqual([]);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    await fixture.whenStable();
    expect(alerts()).toEqual(['Scegli la città.']);

    fixture.componentInstance.form.controls.cityId.setValue(1);
    await fixture.whenStable();
    expect(alerts()).toEqual([]);
  });

  it('has nothing to undo on a new venue', () => {
    const page = open();
    fill(page);
    expect(page.changed()).toBe(false);
  });

  it('opens no form on a venue already approved', () => {
    signedIn.set(true);
    getMyProposals.mockReturnValue(of([{ id: 'v1', status: 'ACTIVE' } as VenueDetailDto]));
    const page = open({}, { venueId: 'v1' });
    expect(page.ready()).toBe(false);
    expect(page.loadError()).toContain('già stato controllato');
  });

  it('points at the venue already there instead of a second one (409)', () => {
    signedIn.set(true);
    const duplicate = new HttpErrorResponse({ status: 409, error: { errors: { existingVenueId: 'v1' } } });
    propose.mockReturnValue(throwError(() => duplicate));
    const page = open();
    fill(page);
    page.send();
    expect(page.existing()).toBe('v1');
    expect(page.sending.error()).toContain("c'è già");
  });
});
