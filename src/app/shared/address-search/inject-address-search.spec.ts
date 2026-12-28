import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { of } from 'rxjs';
import { AddressSuggestion } from '../../core/models/geocoding.model';
import { GeocodingService } from '../../core/services/geocoding.service';
import { SavedAddress, injectAddressSearch } from './inject-address-search';

const ROMA: AddressSuggestion = { label: 'Via Roma 1, Milano', latitude: 45.1, longitude: 9.1 };
const VERDI: AddressSuggestion = { label: 'Via Verdi 9, Milano', latitude: 45.2, longitude: 9.2 };

describe('injectAddressSearch', () => {
  let coords: { latitude: FormControl<number | null>; longitude: FormControl<number | null> };

  beforeEach(() => {
    vi.useFakeTimers();
    coords = { latitude: new FormControl<number | null>(null), longitude: new FormControl<number | null>(null) };
    TestBed.configureTestingModule({
      providers: [{ provide: GeocodingService, useValue: { searchAddress: () => of([ROMA, VERDI]) } }],
    });
  });
  afterEach(() => vi.useRealTimers());

  const inject = (saved?: () => SavedAddress | null) =>
    TestBed.runInInjectionContext(() => injectAddressSearch(coords, 300, saved));
  const find = async (address: ReturnType<typeof inject>, label: string) => {
    address.search.set(label);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(400);
    TestBed.tick();
    return [coords.latitude.value, coords.longitude.value];
  };

  it('fills in the point of a suggestion', async () => {
    expect(await find(inject(), VERDI.label)).toEqual([45.2, 9.2]);
  });

  it('puts back the point of a saved address Photon does not know, and does not ask it on opening', async () => {
    const asked = vi.spyOn(TestBed.inject(GeocodingService), 'searchAddress');
    const own = { address: 'Vicolo Ignoto 3', latitude: 45.9, longitude: 9.9 };
    const address = inject(() => own);
    expect(await find(address, own.address)).toEqual([45.9, 9.9]);
    expect(asked).not.toHaveBeenCalled();

    // A letter added drops the point (AddressSearch); taken away again, it's back.
    await find(address, 'Vicolo Ignoto 33');
    coords.latitude.setValue(null);
    coords.longitude.setValue(null);
    expect(await find(address, own.address)).toEqual([45.9, 9.9]);
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it("keeps a saved address's point, corrected by hand, when its address is found again", async () => {
    // As UpdateVenue does: the venue comes in later, and its address is searched right away.
    const saved = signal<SavedAddress | null>(null);
    const address = inject(saved);
    saved.set({ address: ROMA.label, latitude: 45.9, longitude: 9.9 });
    coords.latitude.setValue(45.9);
    coords.longitude.setValue(9.9);
    expect(await find(address, ROMA.label)).toEqual([45.9, 9.9]);
    // Another address brings its own point; back on the saved one, the saved point.
    expect(await find(address, VERDI.label)).toEqual([45.2, 9.2]);
    expect(await find(address, ROMA.label)).toEqual([45.9, 9.9]);
    // Dropped while another was typed (AddressSearch), and back on the saved one.
    address.search.set('Via Ro');
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(400);
    coords.latitude.setValue(null);
    coords.longitude.setValue(null);
    expect(await find(address, ROMA.label)).toEqual([45.9, 9.9]);
  });
});
