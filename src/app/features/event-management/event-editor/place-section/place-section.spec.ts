import { ComponentFixture, TestBed } from '@angular/core/testing';
import { delay, of } from 'rxjs';
import { CityDto } from '../../../../core/models/city.model';
import { OrganizerDetailDto } from '../../../../core/models/organizer.model';
import { VenueDetailDto, VenuesSummaryDto } from '../../../../core/models/venue.model';
import { GeocodingService } from '../../../../core/services/geocoding.service';
import { OrganizersService } from '../../../../core/services/organizers.service';
import { VenuesService } from '../../../../core/services/venues.service';
import { EventEditorFormStore } from '../event-editor-form.store';
import { PlaceSection } from './place-section';

const CITIES = [{ id: 1, name: 'Milano' }, { id: 2, name: 'Bergamo' }] as CityDto[];
const ZOO = { id: 'o1', name: 'Zoo Club', type: 'CLUB', instagram: null, phone: null } as OrganizerDetailDto;
const SALSA = { id: 'o2', name: 'Salsa Loca', type: 'PERSON', instagram: null, phone: null } as OrganizerDetailDto;
const TWO = { id: 'o3', name: 'Due sale', type: 'CLUB', instagram: null, phone: null } as OrganizerDetailDto;
const ZOO_VENUE = {
  id: 'v1', name: 'Zoo', type: 'CLUB', address: 'Via Zoo 1', cityName: 'Milano', latitude: 45, longitude: 9,
} as VenuesSummaryDto;
const OTHER_VENUE = { ...ZOO_VENUE, id: 'v2', name: 'Sala Isola', address: 'Via Borsieri 12' } as VenuesSummaryDto;
const SCHOOL = { id: 'o4', name: 'Scuola', type: 'SCHOOL', instagram: null, phone: null } as OrganizerDetailDto;
const VENUES: Record<string, VenuesSummaryDto[]> = { o1: [ZOO_VENUE], o2: [], o3: [ZOO_VENUE, OTHER_VENUE], o4: [ZOO_VENUE] };

describe('PlaceSection', () => {
  let fixture: ComponentFixture<PlaceSection>;
  let store: EventEditorFormStore;

  const pickOrganizer = async (organizer: OrganizerDetailDto | null) => {
    store.form.controls.organizerId.setValue(organizer?.id ?? '');
    store.setOrganizer(organizer);
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 40));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        EventEditorFormStore,
        { provide: GeocodingService, useValue: { searchAddress: () => of([]) } },
        { provide: OrganizersService, useValue: { getVenues: (id: string) => of(VENUES[id] ?? []) } },
        {
          provide: VenuesService,
          useValue: {
            getVenues: () => of([]),
            // Later, as over HTTP: the venue search is gone by then.
            getVenueDetail: (id: string) =>
              of({ id, cityId: 1, instagram: null, whatsapp: null } as unknown as VenueDetailDto).pipe(delay(20)),
          },
        },
      ],
    });
    store = TestBed.inject(EventEditorFormStore);
    store.startCreate('admin', null, CITIES);
    fixture = TestBed.createComponent(PlaceSection);
    await fixture.whenStable();
  });

  it("holds a new night at the admin's organizer's one venue", async () => {
    await pickOrganizer(ZOO);

    expect(store.venue()?.id).toBe('v1');
    const value = store.form.getRawValue();
    expect(value.venueId).toBe('v1');
    expect(value.address).toBe('Via Zoo 1');
    expect(value.cityId).toBe(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Via Zoo 1');
  });

  it("says a venue's street and town only, and leaves \"Altro indirizzo\" empty after it", async () => {
    const root = fixture.nativeElement as HTMLElement;
    store.pickVenue({ ...ZOO_VENUE, address: 'Via Zoo 1, 20131, Milan, Lombardy, Italy' });
    await fixture.whenStable();
    expect(root.textContent).toContain('Via Zoo 1, Milano');
    expect(root.textContent).not.toMatch(/20131|Lombardy|Italy/);
    // What's saved is the whole address.
    expect(store.form.controls.address.value).toBe('Via Zoo 1, 20131, Milan, Lombardy, Italy');

    store.form.controls.placeMode.setValue('address');
    await fixture.whenStable();
    expect(root.querySelector<HTMLInputElement>('#editor-address')!.value).toBe('');
    expect(root.querySelector('app-map-preview')).toBeNull();

    store.form.controls.placeMode.setValue('venue');
    await fixture.whenStable();
    expect(store.form.getRawValue()).toEqual(expect.objectContaining({ venueId: 'v1', latitude: 45, longitude: 9 }));
    expect(root.textContent).toContain('Via Zoo 1, Milano');
  });

  it('picks nothing for an organizer with several venues or none', async () => {
    await pickOrganizer(TWO);
    expect(store.form.controls.venueId.value).toBe('');

    await pickOrganizer(SALSA);
    expect(store.form.controls.venueId.value).toBe('');
    // Nothing to show takes no room either.
    expect((fixture.nativeElement as HTMLElement).querySelector('app-own-venues')).toBeNull();
  });

  it("drops the last organizer's venue for one without it, never a venue picked by hand", async () => {
    await pickOrganizer(ZOO);
    await pickOrganizer(SALSA);
    expect(store.form.controls.venueId.value).toBe('');

    store.pickVenue(OTHER_VENUE);
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 40));
    await pickOrganizer(ZOO);
    expect(store.form.controls.venueId.value).toBe('v2');
  });

  it('holds a CLUB publishing for itself at its one venue', async () => {
    store.startCreate('organizer', ZOO, CITIES);
    await pickOrganizer(ZOO);
    expect(store.form.controls.venueId.value).toBe('v1');
  });

  it("leaves a SCHOOL's own night open, with its venue to tap", async () => {
    store.startCreate('organizer', SCHOOL, CITIES);
    await pickOrganizer(SCHOOL);
    expect(store.form.controls.venueId.value).toBe('');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-own-venues')?.textContent).toContain('Zoo');
  });

  it('drops the venue when another city is picked by hand', async () => {
    await pickOrganizer(ZOO);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#editor-city')!.click();
    await fixture.whenStable();
    document.querySelectorAll<HTMLElement>('[role=option]')[1].click();
    await fixture.whenStable();
    expect(store.form.controls.cityId.value).toBe(2);
    expect(store.venue()).toBeNull();
    expect(store.form.controls.venueId.value).toBe('');
    // Nor asked for at once: there was no time to search it.
    expect(store.form.controls.cityId.touched).toBe(true);
    expect((fixture.nativeElement as HTMLElement).querySelector('[role=alert]')).toBeNull();
  });

  it('asks for the venue when it is saved without one', async () => {
    store.form.markAllAsTouched();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role=alert]')?.textContent).toBe('Scegli il locale.');
  });

  it('leaves "Altro indirizzo" alone', async () => {
    store.form.controls.placeMode.setValue('address');
    await pickOrganizer(ZOO);

    expect(store.form.controls.venueId.value).toBe('');
  });
});
