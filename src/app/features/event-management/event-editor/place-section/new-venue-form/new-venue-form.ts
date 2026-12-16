import { Component, inject } from '@angular/core';
import { AddressSearch } from '../../../../../shared/address-search/address-search';
import { ProposedVenueFields } from '../../../../../shared/proposed-venue-fields/proposed-venue-fields';
import { EventEditorFormStore } from '../../event-editor-form.store';

/** «Non trovi il locale? Aggiungilo» (D13), in "Dove" in place of the search: its kind, its name, its
 * Instagram and its address (the night's own, as a picked venue's). It's sent with the night as
 * newVenue and approved with it; one already there is picked instead (the 409, in EventEditor). */
@Component({
  selector: 'app-new-venue-form',
  imports: [ProposedVenueFields, AddressSearch],
  host: { class: 'flex flex-col gap-3.5 rounded-[0.875rem] border border-line bg-(--ev-surface) p-3.5' },
  templateUrl: './new-venue-form.html',
})
export class NewVenueForm {
  protected readonly store = inject(EventEditorFormStore);
}
