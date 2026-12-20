import { effect, inject } from '@angular/core';
import { FormControl } from '@angular/forms';
import { AddressSuggestion } from '../../core/models/geocoding.model';
import { GeocodingService } from '../../core/services/geocoding.service';
import { SEARCH_DEBOUNCE_MS, injectRemoteSearch } from '../../core/utils/remote-search';

/** Photon needs at least this many characters before a search is worth firing. */
const ADDRESS_SEARCH_MIN_LENGTH = 3;

/** Photon address search. Picking a suggestion fills in lat/lng; free typing
 * never clears them. */
export function injectAddressSearch(
  coords: { latitude: FormControl<number | null>; longitude: FormControl<number | null> },
  debounceMs = SEARCH_DEBOUNCE_MS,
) {
  const geocoding = inject(GeocodingService);
  const { search, searching, results: suggestions } = injectRemoteSearch(
    (term) => geocoding.searchAddress(term),
    ADDRESS_SEARCH_MIN_LENGTH,
    debounceMs,
  );

  effect(() => {
    if (searching()) {
      return;
    }
    const suggestion = suggestions().find((s) => s.label === search());
    if (suggestion) {
      coords.latitude.setValue(suggestion.latitude);
      coords.longitude.setValue(suggestion.longitude);
    }
  });

  return {
    search,
    searching,
    suggestions,
    itemToString: (suggestion: AddressSuggestion): string => suggestion.label,
  };
}
