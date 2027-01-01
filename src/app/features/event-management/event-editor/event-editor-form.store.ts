import { Service, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { Subject, catchError, distinctUntilChanged, of, skip, startWith, switchMap } from 'rxjs';
import {
  EVENT_TYPE_OF_VENUE,
  REGULAR_EVENT_TYPES,
  SPECIAL_EVENT_TYPES,
  isSpecialEventType,
  spansDays,
} from '../../../core/config/event-types';
import { isVenueBound } from '../../../core/config/organizer-types';
import { CityDto } from '../../../core/models/city.model';
import { DanceStyleDto } from '../../../core/models/dance-style.model';
import {
  EntryMode,
  EventCreateDto,
  EventDetailDto,
  EventSubmissionDto,
  EventType,
  EventUpdateDto,
} from '../../../core/models/event.model';
import { OrganizerDetailDto } from '../../../core/models/organizer.model';
import { VenueDetailDto, VenueType } from '../../../core/models/venue.model';
import { EventManagementScope } from '../../../core/services/event-management.service';
import { VenuesService } from '../../../core/services/venues.service';
import { instagramHandle, instagramUrl, waMeUrl } from '../../../core/utils/event-format';
import { EventSchedule, scheduleOf, scheduleRange, scheduleStart } from '../../../core/utils/event-schedule';
import { notBlank, optionalInstagram } from '../../../core/utils/form-validators';
import { trackChanges } from '../../../core/utils/track-changes';
import { proposedVenueControls, proposedVenueIdentity } from '../../../shared/proposed-venue-fields/proposed-venue-fields';

/** Where a night is held: one of the venues, or an address of its own. */
export type PlaceMode = 'venue' | 'address';
/** An address and its point on the map. */
interface Spot {
  address: string;
  latitude: number | null;
  longitude: number | null;
}
const NO_SPOT: Spot = { address: '', latitude: null, longitude: null };

function entryOf(event: Pick<EventDetailDto, 'free' | 'price'>): EntryMode {
  if (event.free) return 'free';
  return event.price == null ? 'unknown' : 'paid';
}

/** The venue a night is held at, as the form shows it. Its type gives the night's kind. */
export interface PickedVenue {
  id: string;
  name: string;
  address: string;
  type: VenueType;
}

/** A venue as a list or its detail has it. */
type VenueToPick = PickedVenue & { latitude: number | null; longitude: number | null; cityName?: string };

/** A proposed night's form as it was left for Google's sign-in (EventEditorFormStore.draft): plain
 * data, so it goes through JSON. */
export interface EditorDraft {
  value: ReturnType<EventEditorFormStore['form']['getRawValue']>;
  venue: PickedVenue | null;
  addingVenue: boolean;
}

/** A WhatsApp number as it's typed: digits and spaces, a + in front. */
const PHONE_PATTERN = /^\+?[\d\s]{6,20}$/;

/** The longest description: an Instagram post's caption, pasted whole. */
export const DESCRIPTION_MAX_LENGTH = 2200;

/** The autocompletes write null into their control when their text is emptied (Spartan's
 * resetValue), despite the nonNullable form: read their text through this. */
function textOf(value: string | null): string {
  return (value ?? '').trim();
}

/** The start lies ahead. */
function startsAhead(group: AbstractControl<EventSchedule>): ValidationErrors | null {
  const startAt = scheduleStart(group.getRawValue());
  return startAt && new Date(startAt).getTime() <= Date.now() ? { startsInPast: true } : null;
}

/** A night running over days (one with a day to end on) ends after it starts. A night ends on its
 * day or the next, so always after. */
function endsAfterStart(group: AbstractControl<EventSchedule>): ValidationErrors | null {
  const schedule = group.getRawValue();
  if (!schedule.endDate) return null;
  const range = scheduleRange(schedule);
  return range && range.endAt <= range.startAt ? { endsBeforeStart: true } : null;
}

/** A congress (spansDays) runs over days: it needs the day it ends on. On the day's own control, so the
 * field shows it's missing; the kind is read through its parents, not there yet when first checked. */
function endDayWhenOverDays(control: AbstractControl<string>): ValidationErrors | null {
  const kind = control.parent?.parent?.get('eventType')?.value as EventType | '' | undefined;
  return kind && spansDays(kind) ? Validators.required(control) : null;
}

/** A venue picked, or an address typed: whichever "Dove" says. A venue being added (newVenue, enabled
 * only then) needs its address. */
function placeChosen(form: AbstractControl): ValidationErrors | null {
  const { placeMode, venueId, address } = form.getRawValue();
  const addingVenue = form.get('newVenue')?.enabled;
  if (placeMode === 'venue' && !addingVenue) return venueId ? null : { venueRequired: true };
  return textOf(address) ? null : { addressRequired: true };
}

function priceWhenPaid(form: AbstractControl): ValidationErrors | null {
  const { entry, price } = form.getRawValue();
  return entry === 'paid' && price == null ? { priceRequired: true } : null;
}

/** The number in a wa.me link, with its +. Empty for any other kind of link. */
function phoneOf(whatsappUrl: string | null): string {
  const digits = whatsappUrl?.match(/wa\.me\/(\d+)/)?.[1];
  return digits ? `+${digits}` : '';
}

/**
 * The night's form, for "Nuova serata" and for editing one, and what it knows around it: the
 * organizer, the venue picked, the night being edited. The sections show it; the editor page saves
 * it with createBody() or updateBody(), or submissionBody() for a proposed night. Provided by the
 * editor page: a fresh form on every visit.
 */
@Service({ autoProvided: false })
export class EventEditorFormStore {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly venuesService = inject(VenuesService);

  readonly scope = signal<EventManagementScope>('organizer');
  readonly mode = signal<'create' | 'edit'>('create');
  /** A night someone proposes (scope submitter): what the sections ask and say changes with it. */
  readonly proposing = computed(() => this.scope() === 'submitter');
  /** The night being edited, as it was loaded. */
  readonly event = signal<EventDetailDto | null>(null);
  /** The cities the night can be in, as the editor loaded them: the active ones, and those in arrivo
   * too for a proposed night (D21), or the one of them the edited night is in. */
  readonly cities = signal<CityDto[]>([]);
  /** Who organizes it: the admin's pick, or the organizer's own page. */
  readonly organizer = signal<OrganizerDetailDto | null>(null);
  readonly venue = signal<PickedVenue | null>(null);
  /** A proposed night's venue isn't in the search: it's being added (form.controls.newVenue). */
  readonly addingVenue = signal(false);
  /** A CLUB or a VENUE publishing for itself: only in its own venues (D12). The admin isn't bound. */
  readonly venueBound = computed(() => {
    const organizer = this.organizer();
    return this.scope() === 'organizer' && organizer !== null && isVenueBound(organizer.type);
  });

  /** Whoever proposes a night at a venue may leave the title empty: the backend gives it the venue's
   * name. Read through the control's parent: the form doesn't exist yet when it's first checked. */
  private readonly titleRule = (control: AbstractControl<string>): ValidationErrors | null =>
    this.proposing() && control.parent?.get('placeMode')?.value === 'venue' ? null : notBlank(control);
  /** The start has to lie ahead once its day or its time is touched. Only the end touched (a night that
   * ends later, even one already under way) leaves the start as it was. A proposed night is always sent
   * whole, its start too: checked untouched as well (one under way, or a draft kept for the sign-in). */
  private readonly startRule = (group: AbstractControl<EventSchedule>): ValidationErrors | null =>
    this.proposing() || group.get('date')?.dirty || group.get('start')?.dirty ? startsAhead(group) : null;
  /** A proposed night says at least one style: the backend refuses it without. */
  private readonly stylesRule = (control: AbstractControl<number[]>): ValidationErrors | null =>
    this.proposing() && control.value.length === 0 ? { required: true } : null;
  /** The end may be left empty: by whoever proposes a night, and by whoever edits one that was sent
   * without it, so nobody has to make one up (D20). */
  readonly endOptional = computed(() => this.proposing() || this.event()?.endAt === null);
  /** The end is needed unless it's optional (endOptional); a congress always needs it (it runs over days). */
  private readonly endRule = (control: AbstractControl<string>): ValidationErrors | null => {
    const kind = control.parent?.parent?.get('eventType')?.value as EventType | '' | undefined;
    const optional = this.endOptional() && !(kind && spansDays(kind));
    return optional ? null : Validators.required(control);
  };

  readonly form = this.fb.group(
    {
      organizerId: ['', [Validators.required]],
      title: ['', [this.titleRule, Validators.maxLength(150)]],
      eventType: ['' as EventType | '', [Validators.required]],
      danceStyleIds: [[] as number[], [this.stylesRule]],
      description: ['', [Validators.maxLength(DESCRIPTION_MAX_LENGTH)]],
      schedule: this.fb.group(
        {
          date: ['', [Validators.required]],
          start: ['', [Validators.required]],
          end: ['', [this.endRule]],
          endDate: ['', [endDayWhenOverDays]],
        },
        { validators: [this.startRule, endsAfterStart] },
      ),
      placeMode: ['venue' as PlaceMode],
      // «Non trovi il locale? Aggiungilo» (D13): enabled only while one is being added. Its address and
      // point are the night's own (address, latitude, longitude), as a picked venue's are.
      newVenue: this.fb.group(proposedVenueControls(this.fb)),
      cityId: ['' as number | '', [Validators.required]],
      venueId: [''],
      address: [''],
      latitude: [null as number | null],
      longitude: [null as number | null],
      entry: ['free' as EntryMode],
      price: [null as number | null, [Validators.min(0)]],
      instagram: ['', [optionalInstagram]],
      whatsapp: ['', [Validators.pattern(PHONE_PATTERN)]],
    },
    { validators: [placeChosen, priceWhenPaid] },
  );

  private readonly changes = trackChanges(this.form, () => this.content());
  /** Editing, the form would save something other than the night as it's saved. */
  readonly changed = this.changes.changed;
  /** One more at each «Annulla» (discard): the address search starts over with it. */
  readonly undoRound = signal(0);
  /** The styles startEdit looked the night's up in, for discard(). */
  private styles: DanceStyleDto[] = [];

  private readonly kind = toSignal(this.form.controls.eventType.valueChanges, {
    initialValue: this.form.controls.eventType.value,
  });
  /** A congress (spansDays) runs over days: "Quando" asks for the day it ends on too. A concert, the
   * other special kind, is one night like any other. */
  readonly overDays = computed(() => {
    const kind = this.kind();
    return Boolean(kind) && spansDays(kind as EventType);
  });

  readonly placeMode = toSignal(this.form.controls.placeMode.valueChanges, {
    initialValue: this.form.controls.placeMode.value,
  });
  readonly entry = toSignal(this.form.controls.entry.valueChanges, { initialValue: this.form.controls.entry.value });
  /** Editing a night held at a venue, now at an address of its own: the venue has to come off first. */
  readonly removesVenue = computed(
    () => this.mode() === 'edit' && this.event()?.venue != null && this.placeMode() === 'address',
  );
  /** The venue the night is held at, if "Dove" says it's at one. */
  private readonly heldAt = computed(() => (this.placeMode() === 'venue' ? this.venue() : null));
  /** At a venue the night's kind is the venue's (EVENT_TYPE_OF_VENUE) and can't be picked by hand.
   * Null without one (at an address of its own, or after "Cambia"). */
  readonly venueEventType = computed(() => {
    const venue = this.heldAt();
    return venue ? EVENT_TYPE_OF_VENUE[venue.type] : null;
  });
  private readonly newVenueType = toSignal(this.form.controls.newVenue.controls.type.valueChanges, {
    initialValue: this.form.controls.newVenue.controls.type.value,
  });
  /** The kind the place gives a proposed night, as the backend will (D3b): the venue's, the one being
   * added too, or a social at an address of its own. Null until there's a place. */
  readonly placeKind = computed((): EventType | null => {
    if (this.placeMode() === 'address') return 'EVENT';
    if (!this.addingVenue()) return this.venueEventType();
    const type = this.newVenueType();
    return type ? EVENT_TYPE_OF_VENUE[type] : null;
  });
  /** The pin of a proposed «Serata»: its place's, the disco ball until there's one. */
  readonly serataKind = computed((): EventType => this.placeKind() ?? 'CLUB');
  /** The pin a proposed night will have on the map: a congress's or a concert's own, else its «Serata»'s. */
  readonly pinKind = computed((): EventType => {
    const kind = this.kind();
    return kind && isSpecialEventType(kind) ? kind : this.serataKind();
  });
  /** The special kinds (SPECIAL_EVENT_TYPES) this form can hold: all of them for the admin, and for
   * whoever proposes a night (the admin reviews it before it's out); for an organizer only the one
   * the admin already gave the night, so editing it doesn't take it away. */
  private readonly specialKinds = computed((): readonly EventType[] => {
    switch (this.scope()) {
      case 'admin':
      case 'submitter':
        return SPECIAL_EVENT_TYPES;
      case 'organizer': {
        const saved = this.event()?.eventType;
        return saved && isSpecialEventType(saved) ? [saved] : [];
      }
    }
  });
  /** The kinds that can be picked: the venue's, else every regular one, and the
   * special kinds on top, at a venue too: a congress or a concert is held in a club or a hall all the
   * same. A single one is locked in. Whoever proposes a night picks only «Serata» (the first: the
   * venue's kind, else a social), a congress or a concert. */
  readonly allowedKinds = computed((): readonly EventType[] => {
    const venueKind = this.venueEventType();
    const own = venueKind ? [venueKind] : this.proposing() ? (['EVENT'] as const) : REGULAR_EVENT_TYPES;
    return [...own, ...this.specialKinds()];
  });
  /** Whoever proposes a night at a venue may leave its title empty (titleRule): the form says so. */
  readonly titleOptional = computed(() => this.proposing() && this.placeMode() === 'venue');

  /** The picked venue's detail, once in: its Instagram and WhatsApp come before the organizer's, and it
   * says who organizes there. */
  private readonly venueDetail = signal<VenueDetailDto | null>(null);
  /** Who organizes at the picked venue, for a proposed night (the backend makes them its organizer, D3):
   * null with no venue or while its detail loads, a null name when nobody does. */
  readonly venueOrganizer = computed(() => {
    const detail = this.venueDetail();
    return detail ? { name: detail.organizerName } : null;
  });
  private readonly venuePicked$ = new Subject<string>();
  /** The address, with its point, of the side of "Dove" not on screen: the venue's while at "Altro
   * indirizzo", the one typed there while at a venue. Both are written in the same fields. */
  private otherSpot: Spot = NO_SPOT;

  constructor() {
    this.form.controls.newVenue.disable();

    // Right away and not in an effect: whoever sets "Dove" together with an address (a saved night, a
    // draft, a picked venue) writes the address after it.
    const { placeMode } = this.form.controls;
    placeMode.valueChanges
      .pipe(startWith(placeMode.value), distinctUntilChanged(), skip(1))
      .subscribe((mode) => this.swapSpot(mode));

    // Off to "Altro indirizzo": no venue to add any more. What was typed stays, the address too (swapSpot).
    effect(() => {
      if (this.placeMode() !== 'venue' && this.addingVenue()) untracked(() => this.stopAddingVenue());
    });

    // The picked venue's detail: its city (the organizer's venues don't come with one) and its contacts.
    this.venuePicked$
      .pipe(
        switchMap((id) => this.venuesService.getVenueDetail(id).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe((venue) => {
        if (venue) this.keepVenueDetail(venue);
      });

    // A new night's contacts: the venue's, else the organizer's. Only while nobody has typed in them.
    // Not for a proposed night, which has no contacts: a venue's number the pattern refuses would
    // keep a hidden field invalid.
    effect(() => {
      if (this.mode() !== 'create' || this.proposing()) return;
      const venue = this.venueDetail();
      const organizer = this.organizer();
      this.prefill(this.form.controls.instagram, instagramHandle(venue?.instagram || organizer?.instagram || ''));
      this.prefill(this.form.controls.whatsapp, venue?.whatsapp || organizer?.phone || '');
    });

    // The venue's kind while the night is held there, locked when it's the only one allowed; a special
    // kind already chosen stays. Free again, as it was left, without a venue. Changed only when it differs,
    // so a saved night that already fits isn't sent again. A proposed night is a «Serata» (the first
    // kind) unless it's a congress or a concert, at an address too.
    effect(() => {
      const venue = this.heldAt();
      const kinds = this.allowedKinds();
      const eventType = this.form.controls.eventType;
      const fallback = this.proposing() ? kinds[0] : venue && EVENT_TYPE_OF_VENUE[venue.type];
      if (fallback && !kinds.includes(eventType.value as EventType)) {
        // On a night just opened it's the form's doing: nothing the user has to save or undo.
        const untouched = untracked(() => this.mode() === 'edit' && !this.changed());
        this.setKind(fallback);
        if (untouched) untracked(() => this.changes.markSaved());
      }
      const locked = kinds.length === 1;
      if (locked && eventType.enabled) eventType.disable();
      if (!locked && eventType.disabled) eventType.enable();
    });

    // titleRule, stylesRule, startRule, endRule and endDayWhenOverDays read the scope, "Dove" and the kind:
    // checked again when one changes.
    effect(() => {
      this.scope();
      this.placeMode();
      this.overDays();
      untracked(() => {
        this.form.controls.title.updateValueAndValidity();
        this.form.controls.danceStyleIds.updateValueAndValidity();
        this.form.controls.schedule.controls.end.updateValueAndValidity();
        this.form.controls.schedule.controls.endDate.updateValueAndValidity();
      });
    });

    // Back to a night from a congress: its day to end on goes, so it ends on its day or the next.
    effect(() => {
      const endDate = this.form.controls.schedule.controls.endDate;
      if (this.overDays() || !endDate.value) return;
      endDate.setValue('');
      endDate.markAsDirty();
    });
  }

  /** A new night. The organizer publishes as their page; the admin picks one in the form; whoever
   * proposes one picks none (the backend takes the venue's). With a single city, it's the city. */
  startCreate(scope: EventManagementScope, organizer: OrganizerDetailDto | null, cities: CityDto[]): void {
    this.scope.set(scope);
    this.mode.set('create');
    this.cities.set(cities);
    if (cities.length === 1) this.form.controls.cityId.setValue(cities[0].id);
    if (scope === 'organizer' && organizer) this.form.controls.organizerId.setValue(organizer.id);
    if (scope !== 'admin') this.form.controls.organizerId.disable();
    this.organizer.set(organizer);
  }

  /** A saved night back into the form. Its city and its styles come by name, so they're looked up
   * in the lists. Its organizer can't change. A proposed one asks its venue who organizes there,
   * which may have changed since it was sent. */
  startEdit(scope: EventManagementScope, event: EventDetailDto, cities: CityDto[], styles: DanceStyleDto[]): void {
    this.scope.set(scope);
    this.mode.set('edit');
    this.cities.set(cities);
    this.styles = styles;
    this.event.set(event);
    this.organizer.set(event.organizer);
    const venue = event.venue;
    this.venue.set(venue ? { id: venue.id, name: venue.name, address: venue.address, type: venue.type } : null);
    this.form.reset({
      organizerId: event.organizer?.id ?? '',
      // Named after its venue: left empty for whoever proposed it, so it takes the new one's name if the
      // venue changes (the backend gives it).
      title: scope === 'submitter' && event.title === venue?.name ? '' : event.title,
      eventType: event.eventType,
      danceStyleIds: styles.filter((style) => event.danceStyles.includes(style.name)).map((style) => style.id),
      description: event.description ?? '',
      schedule: scheduleOf(event.startAt, event.endAt, spansDays(event.eventType)),
      placeMode: event.venue ? 'venue' : 'address',
      cityId: cities.find((city) => city.name === event.cityName)?.id ?? '',
      venueId: event.venue?.id ?? '',
      address: event.address,
      latitude: event.latitude,
      longitude: event.longitude,
      entry: entryOf(event),
      price: event.price,
      instagram: event.instagramUrl ? instagramHandle(event.instagramUrl) : '',
      whatsapp: phoneOf(event.whatsappUrl),
    });
    this.otherSpot = NO_SPOT;
    this.form.controls.organizerId.disable();
    // Not for a venue still PENDING: nobody organizes there yet, and the public detail is a 404.
    // Nor for one already asked for: «Annulla» comes back here.
    if (this.venueDetail()?.id !== venue?.id) this.venueDetail.set(null);
    if (scope === 'submitter' && venue && venue.status !== 'PENDING' && !this.venueDetail()) this.venuePicked$.next(venue.id);
    this.changes.markSaved();
  }

  /** «Annulla»: the night being edited, back as it's saved. */
  discard(): void {
    const event = this.event();
    if (!event) return;
    if (this.addingVenue()) this.stopAddingVenue();
    this.startEdit(this.scope(), event, this.cities(), this.styles);
    this.undoRound.update((round) => round + 1);
  }

  /** What saving would keep, to tell a change from none: a venue gives the night its city and its address,
   * and a proposed night that's no special kind is just a «Serata», whichever the venue makes it. */
  private content(): unknown {
    const value = this.form.getRawValue();
    const kind = value.eventType;
    const adding = this.addingVenue();
    return {
      title: value.title.trim(),
      kind: this.proposing() && !(kind && isSpecialEventType(kind)) ? null : kind,
      styles: [...value.danceStyleIds].sort((a, b) => a - b),
      description: value.description.trim(),
      schedule: value.schedule,
      place:
        value.placeMode === 'venue' && !adding
          ? value.venueId
          : [value.cityId, textOf(value.address), value.latitude, value.longitude, adding ? value.newVenue : null],
      entry: value.entry,
      price: value.entry === 'paid' ? value.price : null,
      instagram: value.instagram.trim(),
      whatsapp: value.whatsapp.trim(),
    };
  }

  /** What a proposed night's form holds, to keep across the trip to Google's sign-in (D19). */
  draft(): EditorDraft {
    return { value: this.form.getRawValue(), venue: this.venue(), addingVenue: this.addingVenue() };
  }

  /** A kept draft back into a new proposed night (startCreate first): the venue asked for again, so
   * "Organizza" shows. */
  restoreDraft(draft: EditorDraft): void {
    if (draft.addingVenue) {
      this.form.controls.newVenue.enable();
      this.addingVenue.set(true);
    }
    this.form.patchValue(draft.value);
    this.venue.set(draft.venue);
    // Already in when the link brought it (?venue=): not asked for twice.
    if (draft.venue && this.venueDetail()?.id === draft.venue.id) return;
    this.venueDetail.set(null);
    if (draft.venue) this.venuePicked$.next(draft.venue.id);
  }

  /** The admin's pick of who organizes it. */
  setOrganizer(organizer: OrganizerDetailDto | null): void {
    this.organizer.set(organizer);
  }

  /** A venue, from the search or from the organizer's own: the night takes its address, its place
   * on the map and its kind, then its city and contacts once its detail is in. It's held at a venue
   * from now on: a CLUB or a VENUE editing a night the admin left at an address picks one with
   * "Dove" still on the address, and without this the venue would never be sent. */
  pickVenue(venue: VenueToPick): void {
    this.placeAt(venue);
    // The last venue's detail goes, or it would say who organizes there until this one's is in.
    this.venueDetail.set(null);
    this.venuePicked$.next(venue.id);
  }

  /** A venue whose detail is already in (?venue=, the one a 409 names): picked without asking for it again. */
  pickVenueDetail(venue: VenueDetailDto): void {
    this.placeAt(venue);
    this.keepVenueDetail(venue);
  }

  private placeAt(venue: VenueToPick): void {
    const controls = this.form.controls;
    // Its city by name, should its detail (which has the id) not come in. Before the venue: the search
    // on screen drops the venue when the city changes.
    const city = this.cities().find(({ name }) => name === venue.cityName);
    if (city && city.id !== controls.cityId.value) controls.cityId.setValue(city.id);
    controls.placeMode.setValue('venue');
    controls.venueId.setValue(venue.id);
    controls.venueId.markAsDirty();
    controls.address.setValue(venue.address);
    controls.latitude.setValue(venue.latitude);
    controls.longitude.setValue(venue.longitude);
    this.venue.set({ id: venue.id, name: venue.name, address: venue.address, type: venue.type });
    // The one being added was already there (the 409 of a duplicate): this is it.
    if (this.addingVenue()) this.stopAddingVenue();
  }

  /** «Non trovi il locale? Aggiungilo»: no venue picked, and the address starts empty, so a venue left
   * with "Cambia" doesn't lend it its own. */
  startAddingVenue(): void {
    this.clearVenue();
    const { address, latitude, longitude, newVenue } = this.form.controls;
    address.setValue('');
    latitude.setValue(null);
    longitude.setValue(null);
    newVenue.enable();
    this.addingVenue.set(true);
  }

  /** «Annulla», or a venue picked after all: back to the search, what was typed kept for another try. */
  stopAddingVenue(): void {
    this.form.controls.newVenue.disable();
    this.addingVenue.set(false);
  }

  private setKind(kind: EventType): void {
    const eventType = this.form.controls.eventType;
    if (eventType.value === kind) return;
    eventType.setValue(kind);
    eventType.markAsDirty();
  }

  /** From a venue to "Altro indirizzo" and back, each with its own address: a venue's isn't left in the
   * field, and it's there again with the venue. The one typed for a venue being added is the user's: it stays. */
  private swapSpot(mode: PlaceMode): void {
    if (mode === 'address' && this.addingVenue()) return;
    const { address, latitude, longitude } = this.form.controls;
    const { address: otherAddress, latitude: otherLatitude, longitude: otherLongitude } = this.otherSpot;
    this.otherSpot = { address: address.value, latitude: latitude.value, longitude: longitude.value };
    // The point last: another address drops it (AddressSearch).
    address.setValue(otherAddress);
    latitude.setValue(otherLatitude);
    longitude.setValue(otherLongitude);
  }

  /** "Cambia": the venue goes, its address stays until another is picked. */
  clearVenue(): void {
    this.form.controls.venueId.setValue('');
    this.form.controls.venueId.markAsDirty();
    this.venue.set(null);
    this.venueDetail.set(null);
  }

  /** Everything, for POST. */
  createBody(): EventCreateDto {
    const value = this.form.getRawValue();
    const range = scheduleRange(value.schedule)!;
    return {
      organizerId: value.organizerId,
      venueId: value.placeMode === 'venue' ? value.venueId : null,
      seriesId: null,
      cityId: value.cityId as number,
      title: value.title.trim(),
      eventType: value.eventType as EventType,
      description: value.description.trim() || null,
      flyerUrl: null,
      instagramUrl: value.instagram.trim() ? instagramUrl(value.instagram) : null,
      whatsappUrl: waMeUrl(value.whatsapp),
      startAt: range.startAt,
      endAt: range.endAt,
      free: value.entry === 'free',
      price: value.entry === 'paid' ? value.price : null,
      currency: 'EUR',
      address: textOf(value.address),
      latitude: value.latitude,
      longitude: value.longitude,
      danceStyleIds: value.danceStyleIds,
    };
  }

  /** Only what was changed, for PATCH: the backend keeps whatever isn't sent. An emptied field goes
   * as "" (a null would keep the old value). The start goes only if its day or time was touched:
   * it has to lie ahead, which a night under way no longer does, and moving just the end is fine. */
  updateBody(): EventUpdateDto {
    const controls = this.form.controls;
    const value = this.form.getRawValue();
    const body: EventUpdateDto = {};
    if (controls.title.dirty) body.title = value.title.trim();
    if (controls.eventType.dirty) body.eventType = value.eventType as EventType;
    if (controls.danceStyleIds.dirty) body.danceStyleIds = value.danceStyleIds;
    if (controls.description.dirty) body.description = value.description.trim();
    if (controls.schedule.dirty) {
      const { date, start } = controls.schedule.controls;
      const startAt = scheduleStart(value.schedule);
      if (startAt && (date.dirty || start.dirty)) body.startAt = startAt;
      // No range without an end: a night sent without one keeps none.
      const range = scheduleRange(value.schedule);
      if (range) body.endAt = range.endAt;
    }
    const place = [controls.placeMode, controls.cityId, controls.venueId, controls.address, controls.latitude, controls.longitude];
    if (place.some((control) => control.dirty)) {
      body.cityId = value.cityId as number;
      if (value.placeMode === 'venue') body.venueId = value.venueId;
      body.address = textOf(value.address);
      body.latitude = value.latitude;
      body.longitude = value.longitude;
    }
    // free and price always go together: with free in the body the backend applies the price too,
    // null included (not known, or free), which is the only way to clear an old price.
    if (controls.entry.dirty || controls.price.dirty) {
      body.free = value.entry === 'free';
      body.price = value.entry === 'paid' ? value.price : null;
      body.currency = 'EUR';
    }
    if (controls.instagram.dirty) body.instagramUrl = value.instagram.trim() ? instagramUrl(value.instagram) : '';
    if (controls.whatsapp.dirty) body.whatsappUrl = waMeUrl(value.whatsapp) ?? '';
    return body;
  }

  /** A proposed night, whole, for POST and for PATCH alike (the backend replaces it): one place only,
   * the venue, the venue being added (newVenue, with the city and the address) or the address with
   * its city; the title and the end may be left empty, the venue's name and no end then. «Serata»
   * goes as no kind: the backend takes the venue's, a social without one (D3b). No organizer nor
   * contacts: the backend takes the venue's. */
  submissionBody(): EventSubmissionDto {
    const value = this.form.getRawValue();
    const adding = this.addingVenue();
    const atVenue = value.placeMode === 'venue' && !adding;
    const atAddress = value.placeMode === 'address';
    const end = value.schedule.end ? scheduleRange(value.schedule) : null;
    const kind = value.eventType as EventType | '';
    return {
      venueId: atVenue ? value.venueId : null,
      newVenue: adding
        ? {
            ...proposedVenueIdentity(value.newVenue),
            cityId: value.cityId as number,
            address: textOf(value.address),
            latitude: value.latitude,
            longitude: value.longitude,
          }
        : null,
      cityId: atAddress ? (value.cityId as number) : null,
      address: atAddress ? textOf(value.address) : null,
      latitude: atAddress ? value.latitude : null,
      longitude: atAddress ? value.longitude : null,
      title: value.title.trim() || null,
      eventType: kind && isSpecialEventType(kind) ? kind : null,
      startAt: scheduleStart(value.schedule)!,
      endAt: end?.endAt ?? null,
      danceStyleIds: value.danceStyleIds,
      free: value.entry === 'free',
      price: value.entry === 'paid' ? value.price : null,
      description: value.description.trim() || null,
    };
  }

  private keepVenueDetail(venue: VenueDetailDto): void {
    if (this.form.controls.venueId.value !== venue.id) return;
    this.form.controls.cityId.setValue(venue.cityId);
    this.venueDetail.set(venue);
  }

  private prefill(control: AbstractControl<string>, value: string): void {
    if (control.pristine) control.setValue(value);
  }
}
