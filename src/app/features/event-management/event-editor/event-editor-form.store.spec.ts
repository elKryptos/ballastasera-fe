import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CityDto } from '../../../core/models/city.model';
import { DanceStyleDto } from '../../../core/models/dance-style.model';
import { EventDetailDto } from '../../../core/models/event.model';
import { OrganizerDetailDto } from '../../../core/models/organizer.model';
import { VenueDetailDto } from '../../../core/models/venue.model';
import { VenuesService } from '../../../core/services/venues.service';
import { scheduleRange } from '../../../core/utils/event-schedule';
import { EventEditorFormStore } from './event-editor-form.store';

const MILANO = { id: 1, name: 'Milano' } as CityDto;
const STYLES = [
  { id: 1, name: 'Salsa' },
  { id: 2, name: 'Bachata' },
  { id: 3, name: 'Kizomba' },
] as DanceStyleDto[];
const ORGANIZER = {
  id: 'o1',
  name: 'Salsa Loca Milano',
  type: 'PERSON',
  instagram: 'salsaloca.milano',
  phone: '+39 333 1234567',
} as OrganizerDetailDto;
const VENUE = {
  id: 'v1',
  name: 'Sala Isola',
  type: 'CLUB',
  address: 'Via Borsieri 12, Milano',
  latitude: 45.49,
  longitude: 9.19,
} as const;
const VENUE_DETAIL = { ...VENUE, cityId: 1, instagram: 'sala.isola', whatsapp: null } as unknown as VenueDetailDto;
/** A day well ahead, so the start always lies in the future. */
const FUTURE_DAY = `${new Date().getFullYear() + 1}-11-14`;

const EVENT = {
  id: 'e1',
  title: 'Social Salsa',
  eventType: 'EVENT',
  description: 'Lezione prima della social',
  ...scheduleRange({ date: FUTURE_DAY, start: '21:30', end: '02:00', endDate: '' }),
  free: false,
  price: 10,
  currency: 'EUR',
  address: VENUE.address,
  latitude: VENUE.latitude,
  longitude: VENUE.longitude,
  cityName: 'Milano',
  instagramUrl: 'https://www.instagram.com/salsaloca.milano/',
  whatsappUrl: 'https://wa.me/393331234567',
  organizer: ORGANIZER,
  venue: { id: 'v1', name: 'Sala Isola', address: VENUE.address, type: 'OTHER' },
  danceStyles: ['Salsa', 'Kizomba'],
  status: 'PUBLISHED',
} as unknown as EventDetailDto;

describe('EventEditorFormStore', () => {
  let store: EventEditorFormStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [EventEditorFormStore, { provide: VenuesService, useValue: { getVenueDetail: () => of(VENUE_DETAIL) } }],
    });
    store = TestBed.inject(EventEditorFormStore);
  });

  /** What the user fills in for a new night held at a venue. */
  const fillNewNight = () => {
    store.form.patchValue({
      title: '  Social Salsa ',
      eventType: 'EVENT',
      danceStyleIds: [1, 2],
      schedule: { date: FUTURE_DAY, start: '21:30', end: '02:00' },
    });
    store.pickVenue(VENUE);
  };

  describe('a new night', () => {
    it('is the organizer\'s own page, in the only city, with the organizer\'s contacts', () => {
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      TestBed.tick();
      const value = store.form.getRawValue();
      expect(value.organizerId).toBe('o1');
      expect(store.form.controls.organizerId.disabled).toBe(true);
      expect(value.cityId).toBe(1);
      expect(value.instagram).toBe('salsaloca.milano');
      expect(value.whatsapp).toBe('+39 333 1234567');
    });

    it('leaves the organizer and the city to the admin when there are several', () => {
      store.startCreate('admin', null, [MILANO, { id: 2, name: 'Roma' } as CityDto]);
      expect(store.form.controls.organizerId.enabled).toBe(true);
      expect(store.form.controls.cityId.value).toBe('');
    });

    it('knows the venue\'s city by name when its detail doesn\'t come in', () => {
      vi.spyOn(TestBed.inject(VenuesService), 'getVenueDetail').mockReturnValue(throwError(() => new Error('no')));
      store.startCreate('organizer', ORGANIZER, [MILANO, { id: 2, name: 'Roma' } as CityDto]);
      store.pickVenue({ ...VENUE, cityName: 'Roma' });
      expect(store.form.controls.cityId.value).toBe(2);
      expect(store.form.controls.venueId.value).toBe('v1');
    });

    it('takes the venue\'s address, city and contacts, but keeps a contact typed by hand', () => {
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      store.form.controls.whatsapp.setValue('+39 02 1234567');
      store.form.controls.whatsapp.markAsDirty();
      store.form.controls.cityId.setValue('');
      store.pickVenue(VENUE);
      TestBed.tick();
      const value = store.form.getRawValue();
      expect(value).toEqual(expect.objectContaining({ venueId: 'v1', address: VENUE.address, latitude: 45.49, cityId: 1 }));
      expect(value.instagram).toBe('sala.isola');
      expect(value.whatsapp).toBe('+39 02 1234567');
      expect(store.venue()).toEqual({ id: 'v1', name: 'Sala Isola', address: VENUE.address, type: 'CLUB' });
    });

    it('is sent whole, with the links built from the handle and the number', () => {
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      fillNewNight();
      TestBed.tick();
      const body = store.createBody();
      expect(body).toEqual(expect.objectContaining({
        organizerId: 'o1',
        venueId: 'v1',
        cityId: 1,
        title: 'Social Salsa',
        description: null,
        instagramUrl: 'https://www.instagram.com/sala.isola/',
        whatsappUrl: 'https://wa.me/393331234567',
        free: true,
        price: null,
        currency: 'EUR',
        danceStyleIds: [1, 2],
      }));
      expect(new Date(body.endAt).getDate()).toBe(15);
    });

    it("takes the venue's kind over one picked by hand, and locks it", () => {
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      const { eventType } = store.form.controls;
      eventType.setValue('SCHOOL');
      eventType.markAsDirty();
      store.pickVenue(VENUE);
      TestBed.tick();
      expect(eventType.value).toBe('CLUB');
      expect(eventType.disabled).toBe(true);
      store.pickVenue({ ...VENUE, id: 'v2', type: 'OTHER' });
      TestBed.tick();
      expect(eventType.value).toBe('EVENT');
    });

    it('offers a congress and a concert to the admin only, at a venue too, where it stays', () => {
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      expect(store.allowedKinds()).not.toContain('CONGRESS');
      expect(store.allowedKinds()).not.toContain('CONCERT');

      store.scope.set('admin');
      const { eventType } = store.form.controls;
      store.pickVenue(VENUE);
      TestBed.tick();
      expect(eventType.value).toBe('CLUB');
      expect(eventType.enabled).toBe(true);
      expect(store.allowedKinds()).toEqual(['CLUB', 'CONGRESS', 'CONCERT']);

      eventType.setValue('CONGRESS');
      store.pickVenue({ ...VENUE, id: 'v2', type: 'SCHOOL' });
      TestBed.tick();
      expect(eventType.value).toBe('CONGRESS');
    });

    it("takes a school's kind as any other venue's, over a social picked by hand", () => {
      const SCHOOL_VENUE = { ...VENUE, id: 'v2', type: 'SCHOOL' } as const;
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      const { eventType } = store.form.controls;
      eventType.setValue('EVENT');
      store.pickVenue(SCHOOL_VENUE);
      TestBed.tick();
      expect(eventType.value).toBe('SCHOOL');
      expect(eventType.disabled).toBe(true);

      store.scope.set('admin');
      expect(store.allowedKinds()).toEqual(['SCHOOL', 'CONGRESS', 'CONCERT']);
      store.form.controls.placeMode.setValue('address');
      expect(store.venueEventType()).toBeNull();
    });

    it('frees the kind, as it was left, without a venue', () => {
      store.startCreate('admin', null, [MILANO]);
      const { eventType } = store.form.controls;
      store.pickVenue(VENUE);
      TestBed.tick();
      store.clearVenue();
      TestBed.tick();
      expect(eventType.enabled).toBe(true);
      expect(eventType.value).toBe('CLUB');

      store.pickVenue(VENUE);
      TestBed.tick();
      store.form.controls.placeMode.setValue('address');
      TestBed.tick();
      expect(eventType.enabled).toBe(true);
    });

    it('goes without a venue when held at an address', () => {
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      fillNewNight();
      store.form.patchValue({ placeMode: 'address', address: 'Piazza Duomo 1, Milano' });
      expect(store.createBody().venueId).toBeNull();
    });
  });

  describe('rules', () => {
    beforeEach(() => store.startCreate('admin', null, [MILANO]));

    it("keeps the venue's address and the one typed apart, each back with its side of \"Dove\"", () => {
      const { address, latitude, longitude, placeMode } = store.form.controls;
      const spot = () => [address.value, latitude.value, longitude.value];
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      store.pickVenue(VENUE);
      placeMode.setValue('address');
      TestBed.tick();
      expect(spot()).toEqual(['', null, null]);
      expect(store.form.hasError('addressRequired')).toBe(true);

      store.form.patchValue({ address: 'Piazza Duomo 1', latitude: 45.46, longitude: 9.18 });
      placeMode.setValue('venue');
      TestBed.tick();
      expect(store.venue()?.id).toBe('v1');
      expect(spot()).toEqual([VENUE.address, VENUE.latitude, VENUE.longitude]);

      // A venue left with "Cambia" doesn't lend its address either.
      store.clearVenue();
      placeMode.setValue('address');
      expect(spot()).toEqual(['Piazza Duomo 1', 45.46, 9.18]);
      store.pickVenue(VENUE);
      expect(spot()).toEqual([VENUE.address, VENUE.latitude, VENUE.longitude]);
    });

    it("opens a saved night's other side of \"Dove\" empty, and gives its own back", () => {
      const { address, placeMode } = store.form.controls;
      store.pickVenue({ ...VENUE, address: 'Via Roma 1' });
      placeMode.setValue('address');
      store.startEdit('organizer', { ...EVENT, venue: null, address: 'Piazza Duomo 1' } as unknown as EventDetailDto, [MILANO], STYLES);
      expect(address.value).toBe('Piazza Duomo 1');
      placeMode.setValue('venue');
      expect(address.value).toBe('');
      placeMode.setValue('address');
      expect(address.value).toBe('Piazza Duomo 1');
    });

    it('leaves the address typed for a venue being added at "Altro indirizzo"', () => {
      store.pickVenue(VENUE);
      store.startAddingVenue();
      store.form.controls.address.setValue('Via Roma 1');
      store.form.controls.placeMode.setValue('address');
      TestBed.tick();
      expect(store.form.controls.address.value).toBe('Via Roma 1');
    });

    it('wants a venue, or an address, as "Dove" says', () => {
      expect(store.form.hasError('venueRequired')).toBe(true);
      store.form.controls.placeMode.setValue('address');
      expect(store.form.hasError('addressRequired')).toBe(true);
      store.form.controls.address.setValue('Piazza Duomo 1');
      expect(store.form.hasError('addressRequired')).toBe(false);
    });

    it('wants a price for a paid night', () => {
      store.form.controls.entry.setValue('paid');
      expect(store.form.hasError('priceRequired')).toBe(true);
      store.form.controls.price.setValue(10);
      expect(store.form.hasError('priceRequired')).toBe(false);
    });

    it('sends a price not known yet as not free, with no price', () => {
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      fillNewNight();
      TestBed.tick();
      store.form.controls.price.setValue(10);
      store.form.controls.entry.setValue('unknown');
      expect(store.form.hasError('priceRequired')).toBe(false);
      expect(store.createBody()).toEqual(expect.objectContaining({ free: false, price: null }));
    });

    it('refuses a start already gone, once its day or time is touched', () => {
      const schedule = store.form.controls.schedule;
      schedule.setValue({ date: '2020-01-10', start: '21:00', end: '23:00', endDate: '' });
      expect(schedule.hasError('startsInPast')).toBe(false);
      schedule.controls.end.markAsDirty();
      schedule.updateValueAndValidity();
      expect(schedule.hasError('startsInPast')).toBe(false);
      schedule.controls.start.markAsDirty();
      schedule.updateValueAndValidity();
      expect(schedule.hasError('startsInPast')).toBe(true);
    });

    it('asks a congress for the day it ends, after it starts, and drops it back to a night', () => {
      store.scope.set('admin');
      const { eventType, schedule } = store.form.controls;
      eventType.setValue('CONGRESS');
      schedule.patchValue({ date: FUTURE_DAY, start: '18:00', end: '09:00' });
      TestBed.tick();
      expect(store.overDays()).toBe(true);
      expect(schedule.controls.endDate.hasError('required')).toBe(true);

      schedule.controls.endDate.setValue(FUTURE_DAY);
      expect(schedule.controls.endDate.hasError('required')).toBe(false);
      expect(schedule.hasError('endsBeforeStart')).toBe(true);
      const lastDay = `${new Date().getFullYear() + 1}-11-16`;
      schedule.controls.endDate.setValue(lastDay);
      expect(schedule.hasError('endsBeforeStart')).toBe(false);
      expect(new Date(store.createBody().endAt).getDate()).toBe(16);

      eventType.setValue('EVENT');
      TestBed.tick();
      expect(store.overDays()).toBe(false);
      expect(schedule.controls.endDate.value).toBe('');
      expect(new Date(store.createBody().endAt).getDate()).toBe(15);
    });

    it('keeps a concert to one night: no day to end on, an end past midnight is the next day', () => {
      store.scope.set('admin');
      const { eventType, schedule } = store.form.controls;
      eventType.setValue('CONCERT');
      schedule.patchValue({ date: FUTURE_DAY, start: '21:30', end: '01:00' });
      TestBed.tick();
      expect(store.overDays()).toBe(false);
      expect(schedule.controls.endDate.hasError('required')).toBe(false);
      // FUTURE_DAY is the 14th: 01:00 is the 15th's.
      expect(new Date(store.createBody().endAt).getDate()).toBe(15);
      expect(store.createBody().eventType).toBe('CONCERT');
    });

    it('takes an address emptied by its autocomplete (null) for a missing one', () => {
      store.form.controls.placeMode.setValue('address');
      store.form.controls.address.setValue(null as unknown as string);
      expect(store.form.hasError('addressRequired')).toBe(true);
    });
  });

  describe('editing a night', () => {
    beforeEach(() => store.startEdit('organizer', EVENT, [MILANO], STYLES));

    it('fills the form from the saved night', () => {
      expect(store.form.getRawValue()).toEqual(expect.objectContaining({
        organizerId: 'o1',
        danceStyleIds: [1, 3],
        schedule: { date: FUTURE_DAY, start: '21:30', end: '02:00', endDate: '' },
        placeMode: 'venue',
        cityId: 1,
        venueId: 'v1',
        entry: 'paid',
        price: 10,
        instagram: 'salsaloca.milano',
        whatsapp: '+393331234567',
      }));
      expect(store.form.controls.organizerId.disabled).toBe(true);
      expect(store.form.pristine).toBe(true);
    });

    it("keeps a congress the admin made of the organizer's night", () => {
      store.startEdit('organizer', { ...EVENT, eventType: 'CONGRESS' } as EventDetailDto, [MILANO], STYLES);
      TestBed.tick();
      expect(store.form.controls.eventType.value).toBe('CONGRESS');
      expect(store.allowedKinds()).toEqual(['EVENT', 'CONGRESS']);
      // Its saved end, the next day at 02:00, is the day it ends on.
      expect(store.form.controls.schedule.controls.endDate.value).not.toBe('');
      expect(store.form.valid).toBe(true);
      expect(store.updateBody()).toEqual({});
    });

    it('sends only what changed', () => {
      store.form.controls.title.setValue('Kizomba Night');
      store.form.controls.title.markAsDirty();
      expect(store.updateBody()).toEqual({ title: 'Kizomba Night' });
    });

    it('sends free and price together, clearing the old price when not known', () => {
      store.form.controls.entry.setValue('unknown');
      store.form.controls.entry.markAsDirty();
      expect(store.updateBody()).toEqual({ free: false, price: null, currency: 'EUR' });
    });

    it('opens a night with no price and not free as not known', () => {
      store.startEdit('organizer', { ...EVENT, price: null } as unknown as EventDetailDto, [MILANO], STYLES);
      expect(store.form.controls.entry.value).toBe('unknown');
    });

    it('asks no end of a proposed night sent without one, and moves its start alone', () => {
      store.startEdit('admin', { ...EVENT, endAt: null } as unknown as EventDetailDto, [MILANO], STYLES);
      TestBed.tick();
      expect(store.form.valid).toBe(true);
      const start = store.form.controls.schedule.controls.start;
      start.setValue('22:00');
      start.markAsDirty();
      const { startAt } = scheduleRange({ date: FUTURE_DAY, start: '22:00', end: '02:00', endDate: '' })!;
      expect(store.updateBody()).toEqual({ startAt });
    });

    it('still asks the end of a night that had one', () => {
      store.form.controls.schedule.controls.end.setValue('');
      expect(store.form.controls.schedule.controls.end.invalid).toBe(true);
    });

    it('clears an emptied contact with ""', () => {
      store.form.controls.instagram.setValue('');
      store.form.controls.instagram.markAsDirty();
      expect(store.updateBody()).toEqual({ instagramUrl: '' });
    });

    it('moves just the end, leaving the start as it was', () => {
      const { end } = store.form.controls.schedule.controls;
      end.setValue('03:00');
      end.markAsDirty();
      const body = store.updateBody();
      expect(body.startAt).toBeUndefined();
      expect(new Date(body.endAt!).getHours()).toBe(3);
    });

    it('sends the start too once its time is touched', () => {
      const { start } = store.form.controls.schedule.controls;
      start.setValue('22:00');
      start.markAsDirty();
      const body = store.updateBody();
      expect(new Date(body.startAt!).getHours()).toBe(22);
      expect(body.endAt).toBeDefined();
    });

    it('keeps its kind locked while it matches the venue, and sends nothing for it', () => {
      TestBed.tick();
      expect(store.form.controls.eventType.disabled).toBe(true);
      expect(store.updateBody()).toEqual({});
    });

    it('sends the venue picked by a CLUB for a night the admin left at an address', () => {
      const club = { ...ORGANIZER, type: 'CLUB' } as OrganizerDetailDto;
      store.startEdit('organizer', { ...EVENT, organizer: club, venue: null } as EventDetailDto, [MILANO], STYLES);
      expect(store.form.controls.placeMode.value).toBe('address');
      store.pickVenue({ ...VENUE, id: 'v2', type: 'BAR' });
      TestBed.tick();
      expect(store.updateBody().venueId).toBe('v2');
      expect(store.form.controls.eventType.value).toBe('BAR');
    });

    it('takes the kind of the venue it moves to', () => {
      store.pickVenue({ ...VENUE, id: 'v2', type: 'BAR' });
      TestBed.tick();
      expect(store.form.controls.eventType.value).toBe('BAR');
      expect(store.updateBody().eventType).toBe('BAR');
    });

    it('sends the place with a point typed by hand', () => {
      // As app-spot-field writes it: changed by hand.
      const { latitude, longitude } = store.form.controls;
      latitude.setValue(45.5);
      longitude.setValue(9.2);
      latitude.markAsDirty();
      longitude.markAsDirty();
      expect(store.updateBody()).toEqual(expect.objectContaining({ latitude: 45.5, longitude: 9.2, address: VENUE.address }));
    });

    it('takes the venue off when moved to an address of its own', () => {
      expect(store.removesVenue()).toBe(false);
      store.form.controls.placeMode.setValue('address');
      store.form.controls.placeMode.markAsDirty();
      expect(store.removesVenue()).toBe(true);
      expect(store.updateBody().venueId).toBeUndefined();
    });
  });

  describe('what changed, and «Annulla»', () => {
    const edit = (scope: 'submitter' | 'admin' | 'organizer', event: object = EVENT) => {
      store.startEdit(scope, event as EventDetailDto, [MILANO, { id: 2, name: 'Roma' } as CityDto], STYLES);
      TestBed.tick();
    };

    it('has nothing to save on a new night, nor on one just opened', () => {
      store.startCreate('submitter', null, [MILANO]);
      fillNewNight();
      TestBed.tick();
      expect(store.changed()).toBe(false);
      for (const scope of ['submitter', 'admin', 'organizer'] as const) {
        edit(scope);
        expect(store.changed()).toBe(false);
      }
    });

    it('does not take the kind the form corrects by itself for a change of the user\'s', () => {
      edit('admin', { ...EVENT, venue: { ...EVENT.venue, type: 'BAR' }, eventType: 'CLUB' });
      expect(store.form.controls.eventType.value).toBe('BAR');
      expect(store.changed()).toBe(false);
      store.form.controls.title.setValue('Altro');
      store.discard();
      TestBed.tick();
      expect(store.changed()).toBe(false);
    });

    it('takes a field changed and put back for no change', () => {
      edit('submitter');
      store.form.controls.title.setValue('Altro titolo');
      expect(store.changed()).toBe(true);
      store.form.controls.title.setValue(EVENT.title);
      expect(store.changed()).toBe(false);
      store.form.controls.danceStyleIds.setValue([3, 1]);
      expect(store.changed()).toBe(false);
    });

    it('puts the night back as it was: fields, venue and the marks of what to send', () => {
      edit('organizer');
      const before = store.form.getRawValue();
      store.form.controls.title.setValue('');
      store.form.controls.title.markAsDirty();
      store.form.controls.price.setValue(99);
      store.pickVenue({ ...VENUE, id: 'v2', name: 'Altro locale', address: 'Via Roma 1', type: 'SCHOOL' });
      TestBed.tick();
      expect(store.changed()).toBe(true);

      store.discard();
      TestBed.tick();
      expect(store.changed()).toBe(false);
      expect(store.form.getRawValue()).toEqual(before);
      expect(store.venue()?.id).toBe('v1');
      expect(store.form.valid).toBe(true);
      expect(store.updateBody()).toEqual({});
    });

    it('drops a venue being added, back to the night\'s own', () => {
      edit('submitter');
      store.startAddingVenue();
      store.form.patchValue({ newVenue: { name: 'Bar Sport', type: 'BAR' }, address: 'Via Roma 1' });
      TestBed.tick();
      expect(store.changed()).toBe(true);

      store.discard();
      TestBed.tick();
      expect(store.addingVenue()).toBe(false);
      expect(store.changed()).toBe(false);
      expect(store.submissionBody()).toEqual(expect.objectContaining({ venueId: 'v1', newVenue: null }));
      expect(store.form.valid).toBe(true);
    });

    it('asks for the venue again only when «Annulla» brings back another one', () => {
      const asked = vi.spyOn(TestBed.inject(VenuesService), 'getVenueDetail');
      edit('submitter');
      expect(asked).toHaveBeenCalledTimes(1);
      store.form.controls.title.setValue('Altro');
      store.discard();
      expect(asked).toHaveBeenCalledTimes(1);
      expect(store.venueOrganizer()).not.toBeNull();

      store.clearVenue();
      store.discard();
      expect(asked).toHaveBeenCalledTimes(2);
      expect(store.venueOrganizer()).not.toBeNull();
    });

    it('goes back from an address to the venue, valid with the title left to it', () => {
      edit('submitter', { ...EVENT, title: 'Sala Isola' });
      store.form.controls.placeMode.setValue('address');
      TestBed.tick();
      expect(store.changed()).toBe(true);
      store.discard();
      TestBed.tick();
      expect(store.changed()).toBe(false);
      expect(store.form.valid).toBe(true);
    });
  });

  describe('a proposed night (submitter)', () => {
    /** What whoever proposes a night fills in at a venue: no title, no end. */
    const fillProposal = () => {
      store.form.patchValue({ danceStyleIds: [1], schedule: { date: FUTURE_DAY, start: '21:30' } });
      store.form.controls.schedule.controls.date.markAsDirty();
      store.pickVenue(VENUE);
      TestBed.tick();
    };

    beforeEach(() => store.startCreate('submitter', null, [MILANO]));

    it('needs no organizer, and takes none of the venue\'s contacts', () => {
      fillProposal();
      expect(store.form.controls.organizerId.disabled).toBe(true);
      expect(store.form.controls.whatsapp.value).toBe('');
      expect(store.form.valid).toBe(true);
    });

    it('is sent whole at a venue, without a title nor an end', () => {
      fillProposal();
      const body = store.submissionBody();
      expect(body).toEqual(expect.objectContaining({
        venueId: 'v1',
        newVenue: null,
        cityId: null,
        address: null,
        title: null,
        eventType: null,
        endAt: null,
        free: true,
        price: null,
        description: null,
        danceStyleIds: [1],
      }));
      expect(new Date(body.startAt).getHours()).toBe(21);
    });

    it('needs a title at an address of its own, with its city and its point', () => {
      fillProposal();
      store.form.patchValue({ placeMode: 'address', address: ' Piazza Duomo ', latitude: 45.46, longitude: 9.19 });
      TestBed.tick();
      expect(store.form.controls.title.hasError('required')).toBe(true);
      store.form.controls.title.setValue('Salsa in piazza');
      expect(store.form.valid).toBe(true);
      expect(store.submissionBody()).toEqual(expect.objectContaining({
        venueId: null,
        cityId: 1,
        address: 'Piazza Duomo',
        latitude: 45.46,
        title: 'Salsa in piazza',
      }));
    });

    it('refuses a start already gone even untouched, since it is always sent', () => {
      const started = { ...EVENT, startAt: '2020-01-10T20:00:00Z', endAt: null } as EventDetailDto;
      store.startEdit('submitter', started, [MILANO], STYLES);
      TestBed.tick();
      expect(store.form.controls.schedule.hasError('startsInPast')).toBe(true);
      store.startEdit('admin', started, [MILANO], STYLES);
      TestBed.tick();
      expect(store.form.controls.schedule.hasError('startsInPast')).toBe(false);
    });

    it('needs at least one style, unlike an organizer\'s', () => {
      fillProposal();
      store.form.controls.danceStyleIds.setValue([]);
      expect(store.form.controls.danceStyleIds.invalid).toBe(true);
      store.startCreate('organizer', ORGANIZER, [MILANO]);
      TestBed.tick();
      expect(store.form.controls.danceStyleIds.valid).toBe(true);
    });

    it('leaves empty a title that is just its venue\'s name, so it follows the venue', () => {
      store.startEdit('submitter', { ...EVENT, title: 'Sala Isola' } as EventDetailDto, [MILANO], STYLES);
      expect(store.submissionBody().title).toBeNull();
      store.startEdit('submitter', EVENT, [MILANO], STYLES);
      expect(store.submissionBody().title).toBe('Social Salsa');
    });

    it('does not ask the public detail of a venue still waiting', () => {
      const asked = vi.spyOn(TestBed.inject(VenuesService), 'getVenueDetail');
      const venue = { ...EVENT.venue, status: 'PENDING' };
      store.startEdit('submitter', { ...EVENT, venue } as EventDetailDto, [MILANO], STYLES);
      expect(asked).not.toHaveBeenCalled();
    });

    it('may be a congress, which needs its end', () => {
      fillProposal();
      store.form.controls.eventType.setValue('CONGRESS');
      TestBed.tick();
      expect(store.allowedKinds()).toEqual(['CLUB', 'CONGRESS', 'CONCERT']);
      expect(store.form.controls.schedule.controls.end.hasError('required')).toBe(true);
    });

    it('is a «Serata» of the venue\'s kind, a school\'s too, a social anywhere else', () => {
      fillProposal();
      expect(store.allowedKinds()).toEqual(['CLUB', 'CONGRESS', 'CONCERT']);
      store.pickVenue({ ...VENUE, id: 'v2', type: 'SCHOOL' });
      TestBed.tick();
      expect(store.allowedKinds()[0]).toBe('SCHOOL');
      expect(store.form.controls.eventType.value).toBe('SCHOOL');
      expect(store.submissionBody().eventType).toBeNull();
      store.form.controls.eventType.setValue('CONCERT');
      store.form.controls.placeMode.setValue('address');
      TestBed.tick();
      expect(store.form.controls.eventType.value).toBe('CONCERT');
    });

    it('shows the pin its place gives it: the disco ball without one, its own for a congress', () => {
      const { eventType, newVenue, placeMode } = store.form.controls;
      expect([store.placeKind(), store.pinKind()]).toEqual([null, 'CLUB']);
      store.pickVenue({ ...VENUE, type: 'SCHOOL' });
      TestBed.tick();
      expect([store.placeKind(), store.pinKind()]).toEqual(['SCHOOL', 'SCHOOL']);

      store.startAddingVenue();
      TestBed.tick();
      expect([store.placeKind(), store.pinKind()]).toEqual([null, 'CLUB']);
      newVenue.controls.type.setValue('BAR');
      expect(store.pinKind()).toBe('BAR');

      placeMode.setValue('address');
      TestBed.tick();
      expect(store.pinKind()).toBe('EVENT');
      eventType.setValue('CONGRESS');
      expect([store.serataKind(), store.pinKind()]).toEqual(['EVENT', 'CONGRESS']);
    });

    it('says who organizes at the venue, and leaves the title to it only there', () => {
      expect(store.cities()).toEqual([MILANO]);
      fillProposal();
      expect(store.titleOptional()).toBe(true);
      expect(store.venueOrganizer()).not.toBeNull();
      expect(store.venueOrganizer()?.name).toBeFalsy();
      store.clearVenue();
      expect(store.venueOrganizer()).toBeNull();
      store.form.controls.placeMode.setValue('address');
      TestBed.tick();
      expect(store.titleOptional()).toBe(false);
    });

    it('sends a venue missing from the search as newVenue, with the city and the address', () => {
      fillProposal();
      store.startAddingVenue();
      expect(store.venue()).toBeNull();
      expect(store.form.controls.address.value).toBe('');
      expect(store.form.hasError('addressRequired')).toBe(true);
      store.form.controls.newVenue.setValue({ type: 'BAR', name: ' Bar Sport ', instagram: '@bar.sport' });
      store.form.patchValue({ address: 'Via Roma 1, Milano', latitude: 45.47, longitude: 9.18 });
      expect(store.form.valid).toBe(true);
      expect(store.submissionBody()).toEqual(expect.objectContaining({
        venueId: null,
        cityId: null,
        address: null,
        eventType: null,
        newVenue: {
          cityId: 1,
          name: 'Bar Sport',
          type: 'BAR',
          address: 'Via Roma 1, Milano',
          latitude: 45.47,
          longitude: 9.18,
          instagram: 'bar.sport',
        },
      }));
    });

    it('stops adding a venue on «Annulla», on "Altro indirizzo" and when the one already there is picked', () => {
      fillProposal();
      store.startAddingVenue();
      store.stopAddingVenue();
      expect(store.form.controls.newVenue.disabled).toBe(true);
      expect(store.form.hasError('venueRequired')).toBe(true);

      store.startAddingVenue();
      store.form.controls.placeMode.setValue('address');
      TestBed.tick();
      expect(store.addingVenue()).toBe(false);

      store.form.controls.placeMode.setValue('venue');
      store.startAddingVenue();
      store.pickVenue(VENUE);
      expect(store.addingVenue()).toBe(false);
      expect(store.submissionBody()).toEqual(expect.objectContaining({ venueId: 'v1', newVenue: null }));
    });

    it('comes back whole from a draft kept for the sign-in, a venue being added too', () => {
      fillProposal();
      store.form.controls.title.setValue('Salsa al Tropical');
      const atVenue = JSON.parse(JSON.stringify(store.draft()));
      const sentAtVenue = store.submissionBody();
      store.startAddingVenue();
      store.form.controls.newVenue.setValue({ type: 'BAR', name: 'Bar Sport', instagram: '' });
      store.form.patchValue({ address: 'Via Roma 1, Milano' });
      const adding = JSON.parse(JSON.stringify(store.draft()));

      const fresh = TestBed.runInInjectionContext(() => new EventEditorFormStore());
      fresh.startCreate('submitter', null, [MILANO]);
      fresh.restoreDraft(atVenue);
      TestBed.tick();
      expect(fresh.submissionBody()).toEqual(sentAtVenue);
      expect(fresh.venue()?.id).toBe('v1');
      expect(fresh.form.valid).toBe(true);

      const again = TestBed.runInInjectionContext(() => new EventEditorFormStore());
      again.startCreate('submitter', null, [MILANO]);
      again.restoreDraft(adding);
      expect(again.addingVenue()).toBe(true);
      expect(again.submissionBody().newVenue).toEqual(expect.objectContaining({ name: 'Bar Sport', type: 'BAR' }));
    });

    it('does not ask again for the venue the link already brought, back from the sign-in', () => {
      const asked = vi.spyOn(TestBed.inject(VenuesService), 'getVenueDetail');
      store.pickVenueDetail(VENUE_DETAIL);
      store.restoreDraft(store.draft());
      expect(asked).not.toHaveBeenCalled();
      expect(store.venueOrganizer()).not.toBeNull();
    });

    it('keeps «Non lo so» as paid with no price', () => {
      fillProposal();
      store.form.controls.entry.setValue('unknown');
      expect(store.submissionBody()).toEqual(expect.objectContaining({ free: false, price: null }));
    });

    it('opens without an end when it was saved without one', () => {
      store.startEdit('submitter', { ...EVENT, endAt: null } as unknown as EventDetailDto, [MILANO], STYLES);
      TestBed.tick();
      expect(store.form.controls.schedule.controls.end.value).toBe('');
      expect(store.submissionBody().endAt).toBeNull();
    });
  });
});
