import { HttpErrorResponse } from '@angular/common/http';
import { ElementRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CityDto } from '../../core/models/city.model';
import { VenueDetailDto } from '../../core/models/venue.model';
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
};

describe('VenueProposal', () => {
  const signedIn = signal(false);
  const propose = vi.fn();
  let navigate: ReturnType<typeof vi.spyOn>;

  const open = (query: Record<string, string> = {}): Page => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ElementRef, useValue: new ElementRef(document.createElement('div')) },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
        { provide: EVENT_MANAGEMENT_CONTEXT, useValue: { basePath: '/le-tue-segnalazioni' } },
        { provide: AuthService, useValue: { isAuthenticated: signedIn } },
        { provide: CitiesService, useValue: { getProposable: () => of(CITIES) } },
        { provide: VenuesService, useValue: { propose } },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    return TestBed.runInInjectionContext(() => new VenueProposal()) as Page;
  };

  const fill = (page: Page) =>
    page.form.patchValue({ type: 'SCHOOL', name: ' Salsa Academy ', cityId: 1, address: 'Via Roma 1', instagram: '@salsa_academy' });

  beforeEach(() => {
    signedIn.set(false);
    propose.mockReset();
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
    open();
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

  it('says when the venue was already proposed, since the list may not show it', () => {
    signedIn.set(true);
    propose.mockReturnValue(of({ venue: { id: 'v9', name: 'Salsa Academy' } as VenueDetailDto, created: false }));
    const page = open();
    fill(page);
    page.send();
    expect(TestBed.inject(ToastService).current()?.message).toContain('era già stato segnalato');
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
