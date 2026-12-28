import { Component, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { BrnAutocompleteAnchor, BrnAutocompleteInput, BrnAutocompleteSearch } from '@spartan-ng/brain/autocomplete';
import { HlmAutocompleteImports, HlmAutocompleteSearch } from '@spartan-ng/helm/autocomplete';
import { map, merge, startWith } from 'rxjs';
import { MapPreview } from '../map-preview/map-preview';
import { SEARCH_DEBOUNCE_MS } from '../../core/utils/remote-search';
import { ADDRESS_FIELDS } from './address-fields';
import { SavedAddress, injectAddressSearch } from './inject-address-search';
import { SpotField } from './spot-field';

/** An address searched with Photon like the admin forms, and its spot on a small map once a suggestion
 * is picked (SerataNuova.dc.html, "Altro indirizzo"). An address typed by hand drops the old spot: the
 * backend finds it from the address. Writes into the ADDRESS_FIELDS its page provides: a night's
 * "Dove", a venue being proposed. */
@Component({
  selector: 'app-address-search',
  imports: [ReactiveFormsModule, HlmAutocompleteImports, BrnAutocompleteInput, BrnAutocompleteAnchor, MapPreview, SpotField],
  host: { class: 'flex flex-col gap-2.5' },
  templateUrl: './address-search.html',
})
export class AddressSearch {
  protected readonly controls = inject(ADDRESS_FIELDS);
  /** The address it opens on (an edited night's or venue's, a draft's), with its point; null without one. */
  private readonly openedOn = this.givenAddress();
  protected readonly address = injectAddressSearch(this.controls, SEARCH_DEBOUNCE_MS, () => this.openedOn);
  private readonly autocomplete = viewChild(HlmAutocompleteSearch, { read: BrnAutocompleteSearch });

  /** The picked spot, [lat, lng] like the rest of the app; null until there's one. */
  protected readonly spot = toSignal(
    merge(this.controls.latitude.valueChanges, this.controls.longitude.valueChanges).pipe(
      startWith(null),
      map((): [number, number] | null => {
        const { latitude, longitude } = this.controls;
        return latitude.value !== null && longitude.value !== null ? [latitude.value, longitude.value] : null;
      }),
    ),
    { initialValue: null },
  );

  constructor() {
    // The input shows what's searched, not the control's value: without this it would open empty.
    if (this.openedOn) this.address.search.set(this.openedOn.address);
    // A suggestion sets the spot (injectAddressSearch); anything else typed is a new address
    // without one yet.
    this.controls.address.valueChanges.pipe(takeUntilDestroyed()).subscribe((typed) => {
      if (!this.address.suggestions().some((suggestion) => suggestion.label === typed)) {
        this.controls.latitude.setValue(null);
        this.controls.longitude.setValue(null);
      }
    });
  }

  private givenAddress(): SavedAddress | null {
    const { address, latitude, longitude } = this.controls;
    return address.value ? { address: address.value, latitude: latitude.value, longitude: longitude.value } : null;
  }

  protected openDropdown(): void {
    this.autocomplete()?.open();
  }
}
