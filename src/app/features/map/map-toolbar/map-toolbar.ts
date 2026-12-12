import { Component, computed, inject, input, output } from '@angular/core';
import { ALL_PLACES_QUERY } from '../../../core/config/map-pins';
import { EventFiltersService } from '../../../core/services/event-filters.service';
import { CityChip } from '../../../shared/city-picker/city-chip/city-chip';
import { ActiveChip, ActiveFilterChips, FiltersButton, filterChips } from '../../../shared/event-filters/active-filters';
import { DateRangeChips } from '../../../shared/event-filters/date-range-chips';
import { ViewSwitch } from '../../../shared/event-filters/view-switch';
import { LAYER_CHIPS, MapLayer } from '../map-layer';

/**
 * The map's top bar, the same as /lista's: the city and Mappa | Lista, the Filtri button and the day
 * chips next to it, and — only while any is on — one removable chip per active filter (the places on
 * the map among them) plus "Azzera". Floating straight on the map on phones; the top card of the
 * left-hand panel from md up. What the map shows is in Filtri. While only places show, Lista is
 * theirs: /scuole, every place on "Solo locali e scuole" (ALL_PLACES_QUERY), the schools on "Solo
 * scuole". Day, styles, types and price are EventFiltersService's; the layer is MapPage's, hence the
 * output.
 */
@Component({
  selector: 'app-map-toolbar',
  imports: [ActiveFilterChips, CityChip, DateRangeChips, FiltersButton, ViewSwitch],
  templateUrl: './map-toolbar.html',
  host: { class: 'block' },
})
export class MapToolbar {
  private readonly filters = inject(EventFiltersService);

  readonly layer = input.required<MapLayer>();
  /** The app's city chip ("Dove balli?"), first in the top row: the flag cityPicker is on. */
  readonly cityChip = input(false);
  /** The /lista route is on (feature flag) — otherwise no Mappa | Lista. */
  readonly listEnabled = input(false);
  /** The /scuole route is on: while only places show, Lista goes there. */
  readonly schoolListEnabled = input(false);

  readonly filtersOpened = output<void>();
  /** 'events': the layer's chip removed, or "Azzera". */
  readonly layerChanged = output<MapLayer>();

  /** Mappa | Lista: the nights' list, or the places' while only they show. */
  private readonly toPlaces = computed(
    () => (this.layer() === 'schools' || this.layer() === 'venues') && this.schoolListEnabled(),
  );
  protected readonly showSwitch = computed(() => this.listEnabled() || this.toPlaces());
  protected readonly listPath = computed(() => (this.toPlaces() ? '/scuole' : '/lista'));
  protected readonly listQueryParams = computed(() =>
    this.toPlaces() && this.layer() === 'venues' ? ALL_PLACES_QUERY : null,
  );

  /** The layer's chip first, then the shared filters'. */
  protected readonly chips = computed<ActiveChip[]>(() => {
    const layerLabel = LAYER_CHIPS[this.layer()];
    const layerChip = layerLabel ? [{ key: 'layer', label: layerLabel, remove: () => this.layerChanged.emit('events') }] : [];
    return [...layerChip, ...filterChips(this.filters)];
  });
}
