import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, tap } from 'rxjs';
import { PROPOSED_VENUE_CHOICES, PROPOSED_VENUES_VIEW } from '../../core/config/venue-proposal';
import { CityDto } from '../../core/models/city.model';
import { VenueProposalDto } from '../../core/models/venue.model';
import { landedFromSignIn } from '../../core/routing/signed-in-landing';
import { AuthService } from '../../core/services/auth.service';
import { CitiesService } from '../../core/services/cities.service';
import { ToastService } from '../../core/services/toast.service';
import { VenuesService } from '../../core/services/venues.service';
import { apiErrorMessage, existingVenueId } from '../../core/utils/api-errors';
import { PendingAction } from '../../core/utils/pending-action';
import { sessionDraft } from '../../core/utils/session-draft';
import { trackChanges } from '../../core/utils/track-changes';
import { upcomingCityOf } from '../../core/utils/upcoming-city';
import { ADDRESS_FIELDS } from '../../shared/address-search/address-fields';
import { AddressSearch } from '../../shared/address-search/address-search';
import { AuthModal } from '../../shared/auth-modal/auth-modal';
import { ProposedVenueFields, proposedVenueControls, proposedVenueIdentity } from '../../shared/proposed-venue-fields/proposed-venue-fields';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { CitySelect } from '../../shared/city-select/city-select';
import { FormDock } from '../../shared/form-dock/form-dock';
import { UpcomingCityNote } from '../../shared/upcoming-city-note/upcoming-city-note';
import { EVENT_MANAGEMENT_CONTEXT } from '../event-management/event-management.context';

/** The refusals the backend gives a proposed venue, in the user's words (the duplicate is said apart). */
const PROPOSAL_ERRORS = {
  400: 'Controlla i dati del locale e riprova.',
  403: 'Il tuo account non può segnalare locali.',
  PENDING_VENUES_LIMIT: 'Hai già tanti locali in attesa: potrai segnalarne un altro appena ne controlliamo uno.',
};

const NOT_WAITING = 'Questo locale non si può più modificare: è già stato controllato.';
const EDIT_ERRORS = { 400: PROPOSAL_ERRORS[400], 403: NOT_WAITING, 404: NOT_WAITING };

/** The autocomplete writes null into its control when its text is emptied. */
function addressGiven(control: AbstractControl<string | null>): ValidationErrors | null {
  return (control.value ?? '').trim() ? null : { required: true };
}

type ProposalForm = VenueProposal['form'];

/**
 * «Segnala un locale» (D13, D18): a school or a venue missing from Ballastasera, born PENDING and
 * public once the admin approves it. Its kind and its city may come in the link (?type=, ?city=).
 * Filled in signed out too: Google is asked for only when it's sent (D19), the form kept meanwhile.
 * With a :venueId it corrects one the user proposed, still waiting: its city stays.
 */
@Component({
  selector: 'app-venue-proposal',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    SidebarPushDirective,
    ProposedVenueFields,
    AddressSearch,
    FormDock,
    AuthModal,
    CitySelect,
    UpcomingCityNote,
  ],
  providers: [{ provide: ADDRESS_FIELDS, useFactory: () => inject(VenueProposal).form.controls }],
  host: { class: 'block min-h-dvh bg-ground text-(--ev-text)' },
  templateUrl: './venue-proposal.html',
})
export class VenueProposal {
  protected readonly context = inject(EVENT_MANAGEMENT_CONTEXT);
  private readonly auth = inject(AuthService);
  private readonly venues = inject(VenuesService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly route = inject(ActivatedRoute).snapshot;
  /** ?type= and ?city=: what the link already knows (a school, the city in arrivo). */
  private readonly query = this.route.queryParamMap;
  /** The venue being corrected; null for a new one. */
  protected readonly editingId = this.route.paramMap.get('venueId');
  /** Its form waits for it: the address search takes the spot off an address that comes in later. */
  protected readonly ready = signal(this.editingId === null);
  /** Why there's nothing to correct: not loaded, or no longer waiting. */
  protected readonly loadError = signal<string | null>(null);
  private readonly draft = sessionDraft<ReturnType<ProposalForm['getRawValue']>>(
    'ballastasera.venue-proposal-draft',
    30 * 60 * 1000,
  );

  private readonly fb = inject(NonNullableFormBuilder);
  readonly form = this.fb.group({
    ...proposedVenueControls(this.fb),
    cityId: ['' as number | '', [Validators.required]],
    address: ['', [addressGiven, Validators.maxLength(150)]],
    latitude: [null as number | null],
    longitude: [null as number | null],
  });
  protected readonly controls = this.form.controls;
  private readonly changes = trackChanges(this.form, () => this.body());
  /** Correcting one, the form would save something other than what's saved. */
  protected readonly changed = this.changes.changed;
  /** The venue being corrected as it's saved: what «Annulla» puts back. */
  private saved: ReturnType<ProposalForm['getRawValue']> | null = null;
  /** One more at each «Annulla»: the address search starts over with it. */
  protected readonly undoRound = signal(0);
  /** No cities, no form to send: said in place of the select. */
  protected readonly citiesFailed = signal(false);
  /** Active and in arrivo (D21), as for a night. With one, it's chosen. */
  protected readonly cities = toSignal(
    inject(CitiesService)
      .getProposable()
      .pipe(
        tap((cities) => this.presetCity(cities)),
        catchError(() => {
          this.citiesFailed.set(true);
          return of<CityDto[]>([]);
        }),
      ),
    { initialValue: [] as CityDto[] },
  );
  private readonly cityId = toSignal(
    this.controls.cityId.valueChanges.pipe(startWith(this.controls.cityId.value)),
    { initialValue: this.controls.cityId.value },
  );
  /** No city picked yet, and it should be. From the field's own events, as ScheduleSection.missing: its
   * control is bound inside app-city-select, so touching it there (Esc, a tap outside) wouldn't refresh this page. */
  protected readonly cityMissing = toSignal(
    this.controls.cityId.events.pipe(
      startWith(null),
      map(() => this.controls.cityId.invalid && this.controls.cityId.touched),
    ),
    { initialValue: false },
  );
  /** One in arrivo is labelled so, and picked, said to wait for it (D21). */
  protected readonly upcomingCity = computed(() => upcomingCityOf(this.cities(), this.cityId()));

  protected readonly sending = new PendingAction();
  protected readonly invalidOnSend = signal(false);
  /** The venue was already on Ballastasera (the 409): its page, instead of a second one. */
  protected readonly existing = signal<string | null>(null);
  protected readonly signInOpen = signal(false);
  protected readonly signInText =
    'Accedi con Google per inviare il locale: lo teniamo da parte e lo inviamo appena entri. Niente password da ricordare.';

  constructor() {
    if (this.editingId) {
      this.loadProposal(this.editingId);
      return;
    }
    const type = this.query.get('type')?.toUpperCase();
    const preset = PROPOSED_VENUE_CHOICES.find((choice) => choice.value === type);
    if (preset) this.controls.type.setValue(preset.value);

    // The venue as it was left: sent at once back from signing in, else (given up then) only filled in.
    const kept = this.draft.take();
    if (!kept) return;
    this.form.setValue(kept);
    if (landedFromSignIn()) this.send();
    else this.toasts.show('Abbiamo ripreso il locale che stavi segnalando: controllalo e invialo.');
  }

  /** «Annulla»: the venue as it's saved. */
  protected discard(): void {
    if (!this.saved) return;
    this.form.reset(this.saved);
    // What was wrong was with changes that are gone now.
    this.invalidOnSend.set(false);
    this.sending.error.set(null);
    this.undoRound.update((round) => round + 1);
  }

  protected send(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.invalidOnSend.set(true);
      this.focusFirstInvalid();
      return;
    }
    this.invalidOnSend.set(false);
    this.existing.set(null);
    if (!this.auth.isAuthenticated()) {
      this.draft.keep(this.form.getRawValue());
      this.signInOpen.set(true);
      return;
    }
    const sent = this.editingId
      ? this.venues.updateProposal(this.editingId, this.body()).pipe(map((venue) => ({ venue, created: true })))
      : this.venues.propose(this.body());
    this.sending.run(sent, {
      next: ({ venue, created }) => {
        // Proposed before, maybe by someone else: then it isn't in the list this lands on.
        if (!created) this.toasts.show(`«${venue.name}» era già stato segnalato: lo stiamo controllando.`);
        void this.router.navigate([this.context.basePath], {
          queryParams: PROPOSED_VENUES_VIEW,
          replaceUrl: true,
        });
      },
      errorMessage: (error) => {
        const id = existingVenueId(error);
        // Correcting one, the name may be another waiting venue's: it has no page to point at.
        if (id && this.editingId) return 'C\'è già un altro locale con questo nome in questa città.';
        this.existing.set(id);
        return id ? 'Questo locale c\'è già su Ballastasera.' : apiErrorMessage(error, this.editingId ? EDIT_ERRORS : PROPOSAL_ERRORS);
      },
    });
  }

  /** The dialog closed without leaving for Google: nothing to give back on a later visit. */
  protected signInOpenChanged(open: boolean): void {
    this.signInOpen.set(open);
    if (!open) this.draft.drop();
  }

  /** Back to this form after signing in: its draft waits there. Read when asked. */
  protected signInReturnUrl(): string {
    return this.router.url;
  }

  /** From the user's own list: a waiting venue has no public page to ask. */
  private loadProposal(id: string): void {
    this.venues.getMyProposals().subscribe({
      next: (venues) => {
        const venue = venues.find((v) => v.id === id);
        if (venue?.status !== 'PENDING') {
          this.loadError.set(NOT_WAITING);
          return;
        }
        this.form.setValue({
          type: PROPOSED_VENUE_CHOICES.find((choice) => choice.value === venue.type)?.value ?? '',
          name: venue.name,
          instagram: venue.instagram ?? '',
          cityId: venue.cityId,
          address: venue.address,
          latitude: venue.latitude,
          longitude: venue.longitude,
        });
        this.controls.cityId.disable();
        this.saved = this.form.getRawValue();
        this.changes.markSaved();
        this.ready.set(true);
      },
      error: () => this.loadError.set('Non siamo riusciti a caricare il locale. Riprova tra poco.'),
    });
  }

  private body(): VenueProposalDto {
    const value = this.form.getRawValue();
    return {
      ...proposedVenueIdentity(value),
      cityId: value.cityId as number,
      // Null once emptied: the autocomplete's doing.
      address: (value.address ?? '').trim(),
      latitude: value.latitude,
      longitude: value.longitude,
    };
  }

  /** The form is novalidate, so the browser doesn't take the user to what's missing: this does, and its
   * error is read out with it. */
  private focusFirstInvalid(): void {
    const invalid = this.host.nativeElement.querySelector<HTMLElement>('form .ng-invalid');
    const field = invalid?.matches('input, select, textarea')
      ? invalid
      : invalid?.querySelector<HTMLElement>('input, select, textarea, button');
    field?.focus();
  }

  /** The city in the link (?city=), else the only one; never over one already chosen. */
  private presetCity(cities: CityDto[]): void {
    if (this.controls.cityId.value) return;
    const wanted = Number(this.query.get('city'));
    const city = cities.find((c) => c.id === wanted) ?? (cities.length === 1 ? cities[0] : null);
    if (city) this.controls.cityId.setValue(city.id);
  }
}
