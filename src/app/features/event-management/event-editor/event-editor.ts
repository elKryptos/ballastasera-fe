import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, catchError, finalize, forkJoin, map, of, switchMap, tap, throwError } from 'rxjs';
import { CityDto } from '../../../core/models/city.model';
import { DanceStyleDto } from '../../../core/models/dance-style.model';
import { EventDetailDto } from '../../../core/models/event.model';
import { VenueDetailDto } from '../../../core/models/venue.model';
import { OrganizerDetailDto } from '../../../core/models/organizer.model';
import { CitiesService } from '../../../core/services/cities.service';
import { DanceStylesService } from '../../../core/services/dance-styles.service';
import { EventManagementService, PublisherScope } from '../../../core/services/event-management.service';
import { OrganizersService } from '../../../core/services/organizers.service';
import { VenuesService } from '../../../core/services/venues.service';
import { landedFromSignIn } from '../../../core/routing/signed-in-landing';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { AuthModal } from '../../../shared/auth-modal/auth-modal';
import { FilePreview } from '../../../core/utils/file-preview';
import { upcomingDateParam } from '../../../core/utils/event-schedule';
import { PendingAction } from '../../../core/utils/pending-action';
import { SidebarPushDirective } from '../../../shared/directives/sidebar-push.directive';
import { FormDock } from '../../../shared/form-dock/form-dock';
import { EVENT_MANAGEMENT_CONTEXT } from '../event-management.context';
import { existingVenueId } from '../../../core/utils/api-errors';
import { eventErrorMessage } from '../event-management-errors';
import { editableBySubmitter } from '../submitter-lock';
import { FlyerPicker } from './flyer-picker/flyer-picker';
import { BasicsSection } from './basics-section/basics-section';
import { ContactsSection } from './contacts-section/contacts-section';
import { DescriptionSection } from './description-section/description-section';
import { EntrySection } from './entry-section/entry-section';
import { EventEditorFormStore } from './event-editor-form.store';
import { OrganizerSection } from './organizer-section/organizer-section';
import { PlaceSection } from './place-section/place-section';
import { ScheduleSection } from './schedule-section/schedule-section';
import { reusedVenueNotice } from './reused-venue';
import { dropProposalDraft, keepProposalDraft, takeProposalDraft } from './proposal-draft';

/** What the form starts from: the lists it looks names up in, and the night or the organizer. */
interface EditorStart {
  cities: CityDto[];
  styles: DanceStyleDto[];
  event: EventDetailDto | null;
  organizer: OrganizerDetailDto | null;
  /** ?venue= on a new proposed night («Segnala una serata qui», /luogo/:id): picked from the start. */
  venue: VenueDetailDto | null;
}

/** How the flyer went after saving, told to the night's page through the navigation state. */
type FlyerOutcome = 'ok' | 'uploadFailed' | 'removeFailed';

interface SavedNight {
  event: EventDetailDto;
  flyer: FlyerOutcome;
}

/**
 * "Nuova serata" (nuova) and editing a night (:id/modifica): one form for the admin and the
 * organizer, in five blocks plus the flyer, as on the canvas (SerataNuova). The flyer goes up after
 * the night is saved, so it's picked without saving first. Saving leads to the night's page.
 */
@Component({
  selector: 'app-event-editor',
  imports: [
    NgTemplateOutlet,
    DescriptionSection,
    ReactiveFormsModule,
    RouterLink,
    SidebarPushDirective,
    FlyerPicker,
    OrganizerSection,
    BasicsSection,
    ScheduleSection,
    PlaceSection,
    EntrySection,
    ContactsSection,
    FormDock,
    AuthModal,
  ],
  providers: [EventEditorFormStore],
  host: { class: 'block min-h-dvh bg-ground text-(--ev-text)' },
  templateUrl: './event-editor.html',
})
export class EventEditor {
  protected readonly context = inject(EVENT_MANAGEMENT_CONTEXT);
  protected readonly store = inject(EventEditorFormStore);
  private readonly service = inject(EventManagementService);
  private readonly cities = inject(CitiesService);
  private readonly styles = inject(DanceStylesService);
  private readonly organizers = inject(OrganizersService);
  private readonly venues = inject(VenuesService);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  /** The night being edited; null for a new one. */
  private readonly route = inject(ActivatedRoute).snapshot;
  protected readonly eventId = this.route.paramMap.get('id');
  protected readonly isAdmin = this.context.scope === 'admin';
  /** A night someone proposes: fewer blocks (no organizer, no contacts: they're the venue's), sent for review. */
  protected readonly proposing = this.context.scope === 'submitter';
  /** A new night by an organizer: it's published as their page, which has to be loaded first. */
  private readonly needsOwnPage = this.context.scope === 'organizer' && !this.eventId;
  protected readonly loaded = signal(false);
  protected readonly loadFailed = signal(false);
  /** The night to edit doesn't exist, or isn't of the organizer's page (or wasn't proposed by the
   * submitter): no form. */
  protected readonly missing = signal(false);
  /** A night the user proposed that its organizer now manages (D6), or that was cancelled: no form, the
   * backend would refuse it. Says why; null when it can be edited. */
  protected readonly locked = signal<string | null>(null);
  /** An organizer without a page has nobody to publish as. Whoever proposes a night needs none. */
  protected readonly noOrganizer = computed(() => this.needsOwnPage && this.store.organizer() === null);
  /** The back link: the night's page when editing one that opened; for a new proposed night, where it
   * came from, as «Segnala un locale» (the list needs a session, and this form opens without one, D19);
   * else the list. */
  protected readonly back = computed((): { url: string | string[]; label: string } => {
    if (this.eventId !== null && !this.missing()) return { url: [this.context.basePath, this.eventId], label: 'La serata' };
    if (this.proposing && this.eventId === null) return this.context.back;
    return { url: this.context.basePath, label: this.context.listLabel };
  });

  private readonly flyerFile = signal<File | null>(null);
  private readonly flyerPreview = new FilePreview();
  /** Editing a night with a flyer and «Rimuovi» tapped: it comes off once the night is saved. */
  protected readonly flyerRemoval = signal(false);
  protected readonly flyerShown = computed(
    () => this.flyerPreview.url() ?? (this.flyerRemoval() ? null : (this.store.event()?.flyerUrl ?? null)),
  );
  /** The saved flyer is still being converted: it can't be changed or removed until it's done, or a
   * second conversion would race the first for the same file. */
  protected readonly flyerProcessing = computed(() => this.store.event()?.flyerStatus === 'PROCESSING');
  /** «Rimuovi» for a picked file, or for the saved flyer once it's done converting. While a removal
   * is pending the picker shows «Ripristina» instead, whatever this says. */
  protected readonly flyerRemovable = computed(() => {
    if (this.flyerFile()) return true;
    return !!this.store.event()?.flyerUrl && !this.flyerProcessing();
  });
  /** Editing, something to save: the form's, or a flyer picked or marked to come off. */
  protected readonly changed = computed(
    () => this.eventId !== null && (this.store.changed() || this.flyerFile() !== null || this.flyerRemoval()),
  );
  protected readonly saving = new PendingAction();
  /** The form has something to fix: said by the button, the fields say what. */
  protected readonly invalidOnSave = signal(false);
  /** Read now: the draft waits for the lists, and the navigation is over by then. */
  private readonly fromSignIn = landedFromSignIn();
  /** Google's sign-in, asked for when a proposed night is sent signed out (D19). */
  protected readonly signInOpen = signal(false);
  protected readonly signInText =
    'Accedi con Google per inviare la serata: la teniamo da parte e la inviamo appena entri. Niente password da ricordare.';

  constructor() {
    this.load();
  }

  protected pickFlyer(file: File): void {
    this.flyerFile.set(file);
    this.flyerPreview.show(file);
    // A new flyer replaces the saved one anyway: nothing left to take off.
    this.flyerRemoval.set(false);
  }

  /** A picked file is just dropped (the saved flyer, if any, shows again). The saved flyer is
   * marked to come off on save, so «Salva» stays the only thing that changes the night. */
  protected removeFlyer(): void {
    const hadPick = this.flyerFile() !== null;
    this.flyerFile.set(null);
    this.flyerPreview.clear();
    if (!hadPick && this.store.event()?.flyerUrl) this.flyerRemoval.set(true);
  }

  protected restoreFlyer(): void {
    this.flyerRemoval.set(false);
  }

  /** «Annulla»: the night as it's saved, its flyer too. */
  protected discard(): void {
    this.store.discard();
    this.flyerFile.set(null);
    this.flyerPreview.clear();
    this.flyerRemoval.set(false);
    // What was wrong was with changes that are gone now.
    this.invalidOnSave.set(false);
    this.saving.error.set(null);
  }

  protected save(): void {
    const form = this.store.form;
    if (form.invalid) {
      form.markAllAsTouched();
      this.invalidOnSave.set(true);
      return;
    }
    this.invalidOnSave.set(false);
    // Signed out, a proposed night waits for the sign-in, kept (D19): asked for only now, at the end.
    if (this.proposing && !this.auth.isAuthenticated()) {
      this.askToSignIn();
      return;
    }
    this.saving.run(this.saveNight().pipe(switchMap((event) => this.applyFlyer(event))), {
      // The night's page says so when the flyer didn't go up or didn't come off
      // (managed-event reads flyerFailed and flyerRemoveFailed).
      next: ({ event, flyer }) =>
        this.router.navigate([this.context.basePath, event.id], {
          state: { flyerFailed: flyer === 'uploadFailed', flyerRemoveFailed: flyer === 'removeFailed' },
        }),
      errorMessage: eventErrorMessage,
    });
  }

  /** The night is kept first, its flyer written, then the dialog opens: Google's redirect leaves the
   * page at once. */
  private askToSignIn(): void {
    void keepProposalDraft({ form: this.store.draft(), flyer: this.flyerFile() }).then(() => this.signInOpen.set(true));
  }

  /** Back to this form after signing in: its draft waits there. Read when asked, the navigation here done. */
  protected signInReturnUrl(): string {
    return this.router.url;
  }

  /** The dialog closed without leaving for Google: nothing to give back on a later visit. */
  protected signInOpenChanged(open: boolean): void {
    this.signInOpen.set(open);
    if (!open) dropProposalDraft();
  }

  /** The night as it was left, flyer too: sent at once back from signing in (if it's refused, it stays
   * in the form with the reason), else (given up then) only filled in. */
  private resumeDraft(): void {
    void takeProposalDraft().then((draft) => {
      if (!draft) return;
      this.store.restoreDraft(draft.form);
      if (draft.flyer) this.pickFlyer(draft.flyer);
      if (this.fromSignIn) this.save();
      else this.toasts.show('Abbiamo ripreso la serata che stavi segnalando: controllala e inviala.');
    });
  }

  /** A proposed night goes whole, new or edited (the backend replaces it); the admin's and the
   * organizer's are created whole and then changed bit by bit. */
  private saveNight(): Observable<EventDetailDto> {
    const scope = this.context.scope;
    if (scope === 'submitter') {
      const body = this.store.submissionBody();
      const sent = this.eventId ? this.service.updateSubmission(this.eventId, body) : this.service.submit(body);
      return sent.pipe(
        tap((event) => {
          const notice = reusedVenueNotice(body.newVenue, event);
          if (notice) this.toasts.show(notice);
        }),
        catchError((error: unknown) => this.pickExistingVenue(error)),
      );
    }
    return this.eventId ? this.saveChanges(scope, this.eventId) : this.service.create(scope, this.store.createBody());
  }

  /** The venue being added was already there (D14: a 409 with its id): it's picked in its place, and
   * the error still goes up, so the form says so and the night is sent again by hand, the venue seen.
   * Without its detail nothing was picked: a plain failure, «riprova». */
  private pickExistingVenue(error: unknown): Observable<never> {
    const id = existingVenueId(error);
    if (!id) return throwError(() => error);
    return this.venues.getVenueDetail(id).pipe(
      catchError(() => of(null)),
      switchMap((venue) => {
        if (!venue) return throwError(() => new Error('The existing venue could not be loaded'));
        this.store.pickVenueDetail(venue);
        return throwError(() => error);
      }),
    );
  }

  /** Only what changed. A night leaving its venue for an address has the venue taken off last: the
   * PATCH is what the backend may refuse (an address it can't place, a start already gone), and a
   * refused PATCH leaves the night as it was, venue included. */
  private saveChanges(scope: PublisherScope, id: string): Observable<EventDetailDto> {
    const body = this.store.updateBody();
    const updated =
      Object.keys(body).length > 0
        ? // Saved from here on, even if taking the venue off fails: what «Annulla» goes back to.
          this.service.update(scope, id, body).pipe(tap((event) => this.store.event.set(event)))
        : of(this.store.event()!);
    return this.store.removesVenue() ? updated.pipe(switchMap(() => this.service.removeVenue(id))) : updated;
  }

  /** The flyer, once the night exists: the picked file goes up, or the saved one comes off. Either
   * failing doesn't lose the night: its page says so, and it can be done again there. */
  private applyFlyer(event: EventDetailDto): Observable<SavedNight> {
    const file = this.flyerFile();
    if (file) {
      return this.service.uploadFlyer(this.context.scope, event.id, file).pipe(
        map((uploaded): SavedNight => ({ event: uploaded, flyer: 'ok' })),
        catchError(() => of<SavedNight>({ event, flyer: 'uploadFailed' })),
      );
    }
    if (this.flyerRemoval() && event.flyerUrl) {
      return this.service.deleteFlyer(this.context.scope, event.id).pipe(
        map((updated): SavedNight => ({ event: updated, flyer: 'ok' })),
        catchError(() => of<SavedNight>({ event, flyer: 'removeFailed' })),
      );
    }
    return of<SavedNight>({ event, flyer: 'ok' });
  }

  /** The venue a new proposed night starts at (?venue=, from its page). One that's gone or not public
   * just isn't picked: the night is still sent from the search. */
  private presetVenue(): Observable<VenueDetailDto | null> {
    const id = this.proposing && !this.eventId ? this.route.queryParamMap.get('venue') : null;
    return id ? this.venues.getVenueDetail(id).pipe(catchError(() => of(null))) : of(null);
  }

  /** The cities the night can be in. Those in arrivo too for a proposed one (D21); the admin and the
   * organizer get the active ones, plus the edited night's own when it's in arrivo: without it the
   * form would have no city and could never be saved. Asked for only then. */
  private citiesFor(event: EventDetailDto | null): Observable<CityDto[]> {
    if (this.proposing) return this.cities.getProposable();
    return this.cities.getCities().pipe(
      switchMap((active) =>
        !event || active.some((city) => city.name === event.cityName)
          ? of(active)
          : this.cities
              .getProposable()
              .pipe(map((all) => all.filter((city) => city.isActive || city.name === event.cityName))),
      ),
    );
  }

  private load(): void {
    // For the organizer, another page's night comes back null, like a missing one.
    const event$ = this.eventId ? this.service.getManaged(this.context.scope, this.eventId) : of(null);
    const start: Observable<EditorStart> = forkJoin({
      night: event$.pipe(switchMap((event) => this.citiesFor(event).pipe(map((cities) => ({ event, cities }))))),
      styles: this.styles.getDanceStyles(),
      // Only the organizer's new night needs it: an edited one comes with its organizer.
      organizer: this.needsOwnPage ? this.organizers.ensureMine() : of(null),
      venue: this.presetVenue(),
    }).pipe(map(({ night, ...rest }) => ({ ...night, ...rest })));
    start.pipe(finalize(() => this.loaded.set(true))).subscribe({
      next: ({ cities, styles, event, organizer, venue }) => {
        if (event && this.proposing && !editableBySubmitter(event.status, !!event.organizer?.claimed)) {
          this.locked.set(
            event.organizer?.claimed
              ? 'Questa serata ora la gestisce il suo organizzatore: non puoi più modificarla.'
              : 'Questa serata è annullata: non puoi più modificarla.',
          );
        } else if (event) this.store.startEdit(this.context.scope, event, cities, styles);
        else if (this.eventId) this.missing.set(true);
        else {
          this.store.startCreate(this.context.scope, organizer, cities);
          if (venue) this.store.pickVenueDetail(venue);
          // The day an empty day of Serate offered (?giorno=): a kept draft has the last word.
          const day = this.proposing ? upcomingDateParam(this.route.queryParamMap.get('giorno'), new Date()) : null;
          if (day) this.store.form.controls.schedule.controls.date.setValue(day);
          if (this.proposing) this.resumeDraft();
        }
      },
      error: () => this.loadFailed.set(true),
    });
  }
}
