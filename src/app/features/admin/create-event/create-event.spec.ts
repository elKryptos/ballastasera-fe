import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { OrganizerAdminDto } from '../../../core/models/organizer.model';
import { VenueDetailDto, VenuesSummaryDto } from '../../../core/models/venue.model';
import { AdminService } from '../../../core/services/admin.service';
import { CitiesService } from '../../../core/services/cities.service';
import { DanceStylesService } from '../../../core/services/dance-styles.service';
import { EventsService } from '../../../core/services/events.service';
import { GeocodingService } from '../../../core/services/geocoding.service';
import { OrganizersService } from '../../../core/services/organizers.service';
import { VenuesService } from '../../../core/services/venues.service';
import { CreateEvent } from './create-event';

const ORGANIZER = { id: 'o1', name: 'Salsa Club', instagram: null } as OrganizerAdminDto;
const LONELY = { id: 'o2', name: 'Nessun locale', instagram: null } as OrganizerAdminDto;
const VENUE = { id: 'v1', name: 'Sala Havana', address: 'Via Roma 1', cityName: 'Milano', latitude: 45, longitude: 9 } as VenuesSummaryDto;
const DETAIL = { ...VENUE, cityId: 7, instagram: null, whatsapp: null } as unknown as VenueDetailDto;

describe('CreateEvent', () => {
  let fixture: ComponentFixture<CreateEvent>;
  const form = () => (fixture.componentInstance as unknown as { form: CreateEvent['form'] }).form;
  const wait = async () => {
    await new Promise((resolve) => setTimeout(resolve, 350));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AdminService,
          useValue: {
            getVerifiedOrganizers: () => of({ content: [ORGANIZER, LONELY] }),
            getOrganizer: () => of({ phone: null }),
          },
        },
        { provide: EventsService, useValue: {} },
        { provide: CitiesService, useValue: { getCities: () => of([{ id: 7, name: 'Milano' }]) } },
        { provide: DanceStylesService, useValue: { getDanceStyles: () => of([]) } },
        { provide: GeocodingService, useValue: { searchAddress: () => of([]) } },
        { provide: OrganizersService, useValue: { getVenues: (id: string) => of(id === 'o1' ? [VENUE] : []) } },
        { provide: VenuesService, useValue: { getVenues: () => of([VENUE]), getVenueDetail: () => of(DETAIL) } },
      ],
    });
    fixture = TestBed.createComponent(CreateEvent);
    await fixture.whenStable();
  });

  it("fills in the city, the venue and its address from the organizer's one venue", async () => {
    form().controls.organizerId.setValue('o1');
    await wait();

    const value = form().getRawValue();
    expect(value.cityId).toBe(7);
    expect(value.venueId).toBe('v1');
    expect(value.address).toBe('Via Roma 1');
    expect(value.latitude).toBe(45);
    expect(value.longitude).toBe(9);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector<HTMLInputElement>('#venue')!.value).toBe('Sala Havana');
    expect(element.querySelector<HTMLInputElement>('#address')?.value).toBe('Via Roma 1');
  });

  it('drops the filled-in coordinates when another address is typed', async () => {
    form().controls.organizerId.setValue('o1');
    await wait();
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#address')!;
    input.value = 'Via Torino 5';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await wait();

    const value = form().getRawValue();
    expect(value.address).toBe('Via Torino 5');
    expect(value.latitude).toBeNull();
    expect(value.longitude).toBeNull();
  });

  it('keeps coordinates typed by hand', async () => {
    const { address, latitude, longitude } = form().controls;
    latitude.setValue(45.1);
    latitude.markAsDirty();
    longitude.setValue(9.1);
    longitude.markAsDirty();
    address.setValue('Via Torino 5');
    await wait();
    expect(form().getRawValue()).toMatchObject({ latitude: 45.1, longitude: 9.1 });
  });

  it('leaves the place alone for an organizer with no venue', async () => {
    form().controls.organizerId.setValue('o2');
    await wait();

    expect(form().getRawValue().venueId).toBe('');
  });

  it("drops the last organizer's venue for one without it", async () => {
    form().controls.organizerId.setValue('o1');
    await wait();
    form().controls.organizerId.setValue('o2');
    await wait();

    expect(form().getRawValue().venueId).toBe('');
  });
});
