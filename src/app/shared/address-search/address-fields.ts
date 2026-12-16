import { FormControl } from '@angular/forms';
import { InjectionToken } from '@angular/core';

/** The controls an address is written into: the text, and the point a suggestion or a pasted pair of
 * coordinates gives it. The form that holds them provides them to app-address-search. */
export interface AddressFields {
  address: FormControl<string>;
  latitude: FormControl<number | null>;
  longitude: FormControl<number | null>;
}

/** Provided by whoever shows app-address-search: the nights' editor ("Dove"), «Segnala un locale». */
export const ADDRESS_FIELDS = new InjectionToken<AddressFields>('ADDRESS_FIELDS');
