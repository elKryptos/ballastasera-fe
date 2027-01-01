import { Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { catchError, map, merge, of, startWith, switchMap, tap } from 'rxjs';
import { VenuesSummaryDto } from '../../../../core/models/venue.model';
import { OrganizersService } from '../../../../core/services/organizers.service';
import { Choice, ChoiceGroup } from '../../../../shared/choice-group/choice-group';
import { EventPinIcon } from '../../../../shared/event-filters/pin-icons';
import { CitySelect } from '../../../../shared/city-select/city-select';
import { UpcomingCityNote } from '../../../../shared/upcoming-city-note/upcoming-city-note';
import { EditorSection } from '../editor-section/editor-section';
import { EventEditorFormStore, PlaceMode } from '../event-editor-form.store';
import { AddressSearch } from '../../../../shared/address-search/address-search';
import { ADDRESS_FIELDS } from '../../../../shared/address-search/address-fields';
import { addressShort } from '../../../../core/utils/event-format';
import { pinKindLabel } from '../pin-kind-label';
import { NewVenueForm } from './new-venue-form/new-venue-form';
import { OwnVenues } from './own-venues/own-venues';
import { VenueSearch } from './venue-search/venue-search';
import { upcomingCityOf } from '../../../../core/utils/upcoming-city';

const PLACE_CHOICES: Choice<PlaceMode>[] = [
  { value: 'venue', label: 'In un locale' },
  { value: 'address', label: 'Altro indirizzo' },
];

/**
 * "Dove", the first block of a proposed night and the third of the others: a venue, or an address of its own. A CLUB or a VENUE publishing for itself only picks
 * among its venues (D12). Everyone else chooses the city, then searches the venues in it or types
 * an address; an organizer sees their own venues first. A picked venue gives the night its address,
 * its city and its point on the map.
 */
@Component({
  selector: 'app-place-section',
  host: { class: 'block' },
  imports: [ReactiveFormsModule, EditorSection, ChoiceGroup, VenueSearch, OwnVenues, AddressSearch, NewVenueForm, CitySelect, UpcomingCityNote, EventPinIcon],
  // "Altro indirizzo" and a venue being added write their address into the night's own fields.
  providers: [{ provide: ADDRESS_FIELDS, useFactory: () => inject(EventEditorFormStore).form.controls }],
  templateUrl: './place-section.html',
})
export class PlaceSection {
  protected readonly store = inject(EventEditorFormStore);
  protected readonly controls = this.store.form.controls;
  protected readonly placeChoices = PLACE_CHOICES;
  /** The street and the town: no CAP, region nor country. */
  protected readonly shortAddress = addressShort;
  /** A proposed night's pin, in words: shown with the place that gives it. */
  protected readonly pinLabel = computed(() => pinKindLabel(this.store.pinKind()));

  /** With a single city there's nothing to choose: it's already set. */
  protected readonly chooseCity = computed(() => !this.store.venueBound() && this.store.cities().length > 1);
  /** The admin has no way to take a venue off a night: there, the night moves to another venue. */
  protected readonly canLeaveVenue = computed(
    () => !this.store.venueBound() && !(this.store.scope() === 'admin' && this.store.event()?.venue),
  );
  /** The organizer's page, or the one the admin picked. Whoever proposes a night picks from the search
   * only: the organizer an edited one comes with is the venue's, not theirs. */
  protected readonly ownVenuesOf = computed(() =>
    this.store.proposing() ? null : (this.store.organizer()?.id ?? null),
  );
  private readonly organizers = inject(OrganizersService);
  /** The venue autoPick() put there: the admin's next organizer may replace it. */
  private autoPickedVenueId: string | null = null;
  /** The organizer's own venues, the ones the admin linked to their page. Loaded here and not in
   * OwnVenues, which is gone once a venue is picked: "Cambia" depends on them too. Undefined while loading. */
  protected readonly ownVenues = toSignal(
    toObservable(this.ownVenuesOf).pipe(
      switchMap((id) =>
        id ? this.organizers.getVenues(id).pipe(catchError(() => of<VenuesSummaryDto[]>([]))) : of<VenuesSummaryDto[]>([]),
      ),
      tap((venues) => this.autoPick(venues)),
    ),
  );
  /** Only with something to show: an empty one would still take the section's gap. A CLUB or a VENUE
   * sees it loading and empty too, since its venues are its only choice. */
  protected readonly showOwnVenues = computed(
    () => this.ownVenuesOf() !== null && (this.store.venueBound() || (this.ownVenues()?.length ?? 0) > 0),
  );
  /** A CLUB or a VENUE publishes only in its own venues (D12): with a single one, there's nothing to change it for. */
  protected readonly canChangeVenue = computed(() => !this.store.venueBound() || (this.ownVenues()?.length ?? 0) > 1);
  protected readonly atVenue = computed(() => this.store.venueBound() || this.store.placeMode() === 'venue');
  /** The venues are searched in a city: none until one is chosen. */
  protected readonly cityId = toSignal(
    this.controls.cityId.valueChanges.pipe(startWith(this.controls.cityId.value), map((id) => id || null)),
    { initialValue: null },
  );
  /** A city in arrivo (D21), picked by whoever proposes a night or the edited one's: said to wait for it. */
  protected readonly upcomingCity = computed(() => upcomingCityOf(this.store.cities(), this.cityId()));

  /** What may be said to be missing, each on its own: the city just picked doesn't ask for the venue yet.
   * Each field's own events, as in ScheduleSection.missing: the form's come before they're touched. */
  protected readonly touched = toSignal(
    merge(this.controls.venueId.events, this.controls.address.events, this.controls.cityId.events).pipe(
      startWith(null),
      map(() => ({
        venue: this.controls.venueId.touched,
        address: this.controls.address.touched,
        city: this.controls.cityId.touched,
      })),
    ),
    { requireSync: true },
  );

  /** Another city picked by hand: the venue belongs to the last one, so it goes and is searched again. */
  protected onCityPicked(): void {
    if (this.store.venue()) this.store.clearVenue();
  }

  /** A new night at the organizer's one venue: a CLUB or a VENUE publishing for itself has no other
   * choice (D12), and the admin picking an organizer means the venue linked to their page. Once per
   * organizer, as their venues come in, so "Cambia" leaves the choice open; never over a venue picked
   * by hand, nor over "Altro indirizzo". */
  private autoPick(venues: VenuesSummaryDto[]): void {
    if (this.store.mode() !== 'create' || (this.store.scope() !== 'admin' && !this.store.venueBound())) return;
    const { venueId, placeMode } = this.controls;
    const autoPicked = this.autoPickedVenueId !== null && venueId.value === this.autoPickedVenueId;
    if (venueId.value && !autoPicked) return;
    if (venues.length === 1 && placeMode.value === 'venue') {
      this.store.pickVenue(venues[0]);
      this.autoPickedVenueId = venues[0].id;
    } else if (autoPicked) {
      // The last organizer's venue isn't this one's.
      this.store.clearVenue();
      this.autoPickedVenueId = null;
    }
  }
}
