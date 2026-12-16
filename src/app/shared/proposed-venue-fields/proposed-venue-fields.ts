import { Component, input } from '@angular/core';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PROPOSED_VENUE_CHOICES, ProposedVenueType } from '../../core/config/venue-proposal';
import { VenueProposalDto } from '../../core/models/venue.model';
import { instagramHandle } from '../../core/utils/event-format';
import { notBlank, optionalInstagram } from '../../core/utils/form-validators';
import { ChoiceGroup } from '../choice-group/choice-group';
import { InstagramInput } from '../instagram-input/instagram-input';
import { RequestField } from '../request-field/request-field';

/** What a proposed venue is (D13): its kind, its name and its Instagram. */
export interface ProposedVenueControls {
  type: FormControl<ProposedVenueType | ''>;
  name: FormControl<string>;
  instagram: FormControl<string>;
}

/** The controls, with the rules the backend checks: one place for both forms that propose a venue. */
export function proposedVenueControls(fb: NonNullableFormBuilder): ProposedVenueControls {
  return {
    type: fb.control<ProposedVenueType | ''>('', Validators.required),
    name: fb.control('', [notBlank, Validators.maxLength(100)]),
    instagram: fb.control('', optionalInstagram),
  };
}

/** Their values as the backend takes them (VenueProposalDto): the name trimmed, the handle alone. */
export function proposedVenueIdentity(value: {
  type: ProposedVenueType | '';
  name: string;
  instagram: string;
}): Pick<VenueProposalDto, 'type' | 'name' | 'instagram'> {
  return {
    type: value.type as ProposedVenueType,
    name: value.name.trim(),
    instagram: instagramHandle(value.instagram) || null,
  };
}

/** «Che cos'è», «Nome» and «Instagram» of a proposed venue: in «Segnala un locale» and in the nights'
 * editor («Non trovi il locale? Aggiungilo»). The address is the page's own (app-address-search). */
@Component({
  selector: 'app-proposed-venue-fields',
  imports: [ReactiveFormsModule, ChoiceGroup, RequestField, InstagramInput],
  host: { class: 'contents' },
  templateUrl: './proposed-venue-fields.html',
})
export class ProposedVenueFields {
  readonly controls = input.required<ProposedVenueControls>();
  /** Prefix of the fields' ids, unique on the page. */
  readonly fieldId = input.required<string>();
  protected readonly typeChoices = PROPOSED_VENUE_CHOICES;
}
