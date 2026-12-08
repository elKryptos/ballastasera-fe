import { Component, computed, inject, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ALL_PLACES_QUERY, EVENT_TYPE_LABELS } from '../../../core/config/map-pins';
import { EventFiltersService } from '../../../core/services/event-filters.service';
import { CityChip } from '../../../shared/city-picker/city-chip/city-chip';
import { DateRangeChips } from '../../../shared/event-filters/date-range-chips';
import { VenuePinIcon } from '../../../shared/event-filters/pin-icons';
import { ViewSwitch } from '../../../shared/event-filters/view-switch';
import { LAYER_CHIPS, LAYER_OPTIONS, MapLayer } from '../map-layer';

interface ActiveChip {
  key: string;
  label: string;
  remove: () => void;
  /** From md up the layer has its own switch, so its chip would repeat it. */
  mobileOnly?: boolean;
}

/**
 * The map's top bar: Mappa | Lista, the Filtri button (on phones with Scuole, the
 * schools' layer at a tap, beside it) and the day chips next to it, and — only while any is on — one removable chip per active filter
 * plus "Azzera". Floating straight on the map on phones; the top card of the
 * left-hand panel from md up, where what the map shows (Serate | Locali e
 * scuole | Scuole | Entrambi) gets a switch of its own, one click away instead
 * of inside Filtri. While only places show, Lista is theirs: /scuole, every
 * place on "Locali e scuole" (ALL_PLACES_QUERY), the schools on "Scuole". Day,
 * styles, types and price are EventFiltersService's; the layer is MapPage's,
 * hence the output.
 */
@Component({
  selector: 'app-map-toolbar',
  imports: [CityChip, DateRangeChips, ViewSwitch, NgTemplateOutlet, VenuePinIcon],
  templateUrl: './map-toolbar.html',
  host: { class: 'block' },
})
export class MapToolbar {
  protected readonly filters = inject(EventFiltersService);

  readonly layer = input.required<MapLayer>();
  /** The app's city chip ("Dove balli?"), first in the top row: the flag cityPicker is on. */
  readonly cityChip = input(false);
  /** The /lista route is on (feature flag) — otherwise no Mappa | Lista. */
  readonly listEnabled = input(false);
  /** The /scuole route is on: while only places show, Lista goes there. */
  readonly schoolListEnabled = input(false);

  readonly filtersOpened = output<void>();
  /** Picked on the switch, or 'events' when the layer's chip is removed. */
  readonly layerChanged = output<MapLayer>();

  protected readonly layerOptions = LAYER_OPTIONS;
  /** Mappa | Lista: the nights' list, or the places' while only they show. */
  private readonly toPlaces = computed(
    () => (this.layer() === 'schools' || this.layer() === 'venues') && this.schoolListEnabled(),
  );
  protected readonly showSwitch = computed(() => this.listEnabled() || this.toPlaces());
  protected readonly listPath = computed(() => (this.toPlaces() ? '/scuole' : '/lista'));
  protected readonly listQueryParams = computed(() =>
    this.toPlaces() && this.layer() === 'venues' ? ALL_PLACES_QUERY : null,
  );

  protected readonly chips = computed<ActiveChip[]>(() => {
    const chips: ActiveChip[] = [];
    // "Solo scuole" is the Scuole chip, pressed, on phones: no chip of its own there.
    const layerLabel = this.layer() === 'schools' ? null : LAYER_CHIPS[this.layer()];
    if (layerLabel) {
      chips.push({ key: 'layer', label: layerLabel, remove: () => this.layerChanged.emit('events'), mobileOnly: true });
    }
    for (const name of this.filters.styles()) {
      chips.push({ key: `style:${name}`, label: name, remove: () => this.filters.toggleStyle(name) });
    }
    for (const type of this.filters.types()) {
      chips.push({ key: `type:${type}`, label: EVENT_TYPE_LABELS[type], remove: () => this.filters.toggleType(type) });
    }
    if (this.filters.freeOnly()) {
      chips.push({ key: 'free', label: 'Gratis', remove: () => this.filters.freeOnly.set(false) });
    }
    return chips;
  });

  /** From md up, the chips row only shows when there's more than the layer's. */
  protected readonly hasDesktopChips = computed(() => this.chips().some((chip) => !chip.mobileOnly));

  protected clearAll(): void {
    this.filters.clear();
    this.layerChanged.emit('events');
  }
}
