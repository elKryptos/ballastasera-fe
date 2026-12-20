import { effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { distinctUntilChanged, startWith } from 'rxjs';
import { AddressSuggestion } from '../../core/models/geocoding.model';
import { GeocodingService } from '../../core/services/geocoding.service';
import { SEARCH_DEBOUNCE_MS, injectRemoteSearch } from '../../core/utils/remote-search';

/** Photon needs at least this many characters before a search is worth firing. */
const ADDRESS_SEARCH_MIN_LENGTH = 3;

/** Photon address search. Picking a suggestion fills in lat/lng; free typing
 * never clears them: see dropStaleSpot. */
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

/** For a form that creates something: another address typed by hand drops the coordinates a suggestion
 * or a venue filled in, which are the last address's, and the backend finds the new one's. Coordinates
 * typed by hand (dirty) stay. Call after injectAddressSearch, with its suggestions: picking one is no
 * typing, and it brings its own. */
export function dropStaleSpot(
  controls: {
    address: FormControl<string>;
    latitude: FormControl<number | null>;
    longitude: FormControl<number | null>;
  },
  suggestions: () => AddressSuggestion[],
): void {
  const { address, latitude, longitude } = controls;
  // distinctUntilChanged: disable()/enable() re-emit the same address.
  address.valueChanges.pipe(startWith(address.value), distinctUntilChanged(), takeUntilDestroyed()).subscribe((typed) => {
    if (latitude.dirty || longitude.dirty || suggestions().some((suggestion) => suggestion.label === typed)) return;
    latitude.setValue(null);
    longitude.setValue(null);
  });
}
