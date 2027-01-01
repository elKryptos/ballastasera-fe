import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Navigation, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { EventDetailDto } from '../../../core/models/event.model';
import { SIGNED_IN_LANDING } from '../../../core/routing/signed-in-landing';
import { AuthService } from '../../../core/services/auth.service';
import { CitiesService } from '../../../core/services/cities.service';
import { DanceStylesService } from '../../../core/services/dance-styles.service';
import { EventManagementService } from '../../../core/services/event-management.service';
import { OrganizersService } from '../../../core/services/organizers.service';
import { ToastService } from '../../../core/services/toast.service';
import { VenuesService } from '../../../core/services/venues.service';
import { scheduleRange } from '../../../core/utils/event-schedule';
import { EVENT_MANAGEMENT_CONTEXT } from '../event-management.context';
import { EventEditor } from './event-editor';
import { EditorDraft, EventEditorFormStore } from './event-editor-form.store';
import { keepProposalDraft } from './proposal-draft';

const CITY = { id: 1, name: 'Milano', isActive: true };
const VENUE = { id: 'v1', name: 'Sala Isola', address: 'Via Borsieri 12, Milano', type: 'CLUB', status: 'ACTIVE' };
const EVENT = {
  id: 'e1', title: 'Social Salsa', eventType: 'CLUB', description: null,
  ...scheduleRange({ date: `${new Date().getFullYear() + 1}-11-14`, start: '21:30', end: '02:00', endDate: '' }),
  free: true, price: null, address: VENUE.address, latitude: 45.49, longitude: 9.19, cityName: 'Milano',
  instagramUrl: null, whatsappUrl: null, organizer: { id: 'o1', type: 'PERSON' }, venue: VENUE,
  danceStyles: ['Salsa'], status: 'PUBLISHED', flyerUrl: 'https://flyer', flyerStatus: 'READY',
} as unknown as EventDetailDto;

/** Its protected side, as the template reaches it. */
type Page = EventEditor & {
  store: EventEditorFormStore;
  changed: () => boolean;
  save(): void;
  discard(): void;
  pickFlyer(file: File): void;
  removeFlyer(): void;
  flyerShown: () => string | null;
  saving: { error: () => string | null };
};

describe('EventEditor, editing a night', () => {
  const update = vi.fn();
  const removeVenue = vi.fn();

  const open = (): Page => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        EventEditorFormStore,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'e1' }), queryParamMap: convertToParamMap({}) } } },
        { provide: EVENT_MANAGEMENT_CONTEXT, useValue: { scope: 'organizer', basePath: '/serate-pubblicate' } },
        { provide: AuthService, useValue: { isAuthenticated: () => true } },
        { provide: CitiesService, useValue: { getCities: () => of([CITY]) } },
        { provide: DanceStylesService, useValue: { getDanceStyles: () => of([{ id: 1, name: 'Salsa' }]) } },
        { provide: OrganizersService, useValue: {} },
        { provide: VenuesService, useValue: {} },
        { provide: EventManagementService, useValue: { getManaged: () => of(EVENT), update, removeVenue } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new EventEditor()) as Page;
    TestBed.tick();
    return page;
  };

  it('counts the flyer as a change, picked or taken off, and «Annulla» puts it back', () => {
    URL.createObjectURL = () => 'blob:flyer';
    URL.revokeObjectURL = () => undefined;
    const page = open();
    expect(page.changed()).toBe(false);

    page.pickFlyer(new File(['x'], 'flyer.png'));
    expect(page.changed()).toBe(true);
    page.discard();
    expect(page.changed()).toBe(false);

    page.removeFlyer();
    expect(page.changed()).toBe(true);
    page.discard();
    expect(page.changed()).toBe(false);
    expect(page.flyerShown()).toBe('https://flyer');
  });

  it('goes back to what was saved when only taking the venue off failed', () => {
    update.mockReturnValue(of({ ...EVENT, title: 'Titolo nuovo' }));
    removeVenue.mockReturnValue(throwError(() => new Error('no')));
    const page = open();
    page.store.form.controls.title.setValue('Titolo nuovo');
    page.store.form.controls.title.markAsDirty();
    page.store.form.controls.placeMode.setValue('address');
    page.store.form.controls.address.setValue('Piazza Duomo 1, Milano');
    TestBed.tick();
    page.save();
    expect(removeVenue).toHaveBeenCalled();
    expect(page.saving.error()).not.toBeNull();

    page.discard();
    TestBed.tick();
    expect(page.store.form.controls.title.value).toBe('Titolo nuovo');
    expect(page.store.venue()?.id).toBe('v1');
    expect(page.changed()).toBe(false);
  });
});

describe('EventEditor, a proposed night kept for the sign-in (D19)', () => {
  const DRAFT = { value: { title: 'Salsa al Tropical' }, venue: null, addingVenue: false } as unknown as EditorDraft;

  /** The editor opened with the draft kept, once it's back in the form; save() only spied on. */
  const open = async (info?: typeof SIGNED_IN_LANDING) => {
    await keepProposalDraft({ form: DRAFT, flyer: null });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        EventEditorFormStore,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}), queryParamMap: convertToParamMap({}) } } },
        { provide: EVENT_MANAGEMENT_CONTEXT, useValue: { scope: 'submitter', basePath: '/le-tue-segnalazioni' } },
        { provide: AuthService, useValue: { isAuthenticated: () => true } },
        { provide: CitiesService, useValue: { getProposable: () => of([CITY]) } },
        { provide: DanceStylesService, useValue: { getDanceStyles: () => of([]) } },
        { provide: OrganizersService, useValue: {} },
        { provide: VenuesService, useValue: {} },
        { provide: EventManagementService, useValue: {} },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue({ extras: { info } } as Navigation);
    const page = TestBed.runInInjectionContext(() => new EventEditor()) as Page;
    const save = vi.spyOn(page, 'save').mockImplementation(() => undefined);
    await vi.waitFor(() => expect(page.store.form.controls.title.value).toBe('Salsa al Tropical'));
    return save;
  };

  it('is sent at once back from signing in', async () => {
    expect(await open(SIGNED_IN_LANDING)).toHaveBeenCalledOnce();
    expect(TestBed.inject(ToastService).current()).toBeNull();
  });

  it('is only filled in when the form is opened later', async () => {
    expect(await open()).not.toHaveBeenCalled();
    expect(TestBed.inject(ToastService).current()?.message).toContain('Abbiamo ripreso la serata');
  });
});
