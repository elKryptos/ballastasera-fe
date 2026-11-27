import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventType } from '../../core/models/event.model';
import { addressTown, formatClock, isLiveAt, Pricing } from '../../core/utils/event-format';
import { isHalloweenEvent, nightHeading, nightOf } from '../../core/utils/event-filters';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { DateRangeChips } from '../../shared/event-filters/date-range-chips';
import { EventFiltersDialog } from '../../shared/event-filters/event-filters-dialog';
import { EventPinIcon } from '../../shared/event-filters/pin-icons';
import { EventPrice } from '../../shared/event-price/event-price';
import { EventFiltersService } from '../../core/services/event-filters.service';
import { AREAS, ListSort, NightsList, NightsListItem, SORTS, provideNightsList } from '../../shared/nights-list/nights-list';
import { NextNight } from './next-night/next-night';

/** How the Serate tab opens: the whole city, the most popular nights of each day first. */
const DEFAULT_SORT: ListSort = 'popular';

/** One compact card, already formatted for the template. */
interface SerataRow {
  id: string;
  title: string;
  /** When it starts, or "Live" while it's on. */
  start: string;
  live: boolean;
  /** The venue, else the town. */
  place: string | null;
  flyerUrl: string | null;
  eventType: EventType;
  pricing: Pricing;
  going: number;
  /** The visitor goes: "Ci vai", the card ringed in rose. */
  goingMe: boolean;
  /** Named for Halloween, among the Halloween nights: first, in pumpkin. */
  halloween: boolean;
}

interface SerataGroup {
  night: number;
  heading: string;
  rows: SerataRow[];
}

/**
 * The Serate tab (/serate, canvas "Menu rivisto", proposta B): where to dance, at a glance. The
 * soonest night the visitor goes to on top («Ci vai»), then the city's nights day by day in compact
 * cards, the most popular first. Few filters of its own: the city, how far, the order — the days
 * shared with the map. Styles, type and price are the map's, and its Lista's (/lista): not applied
 * here. The search is NightsList, shared with that Lista.
 */
@Component({
  selector: 'app-serate',
  imports: [RouterLink, SidebarPushDirective, DateRangeChips, EventFiltersDialog, EventPinIcon, EventPrice, NextNight],
  templateUrl: './serate.html',
  providers: [provideNightsList({ mapFilters: false, sort: DEFAULT_SORT })],
  host: { class: 'block min-h-dvh bg-ground text-(--ev-text)' },
})
export class Serate {
  protected readonly list = inject(NightsList);
  private readonly filters = inject(EventFiltersService);

  protected readonly areas = AREAS;
  protected readonly sorts = SORTS;
  protected readonly filtersOpen = signal(false);

  /** On the Filtri button and for "Azzera": what differs from how the tab opens. */
  protected readonly filterCount = computed(
    () => Number(this.list.area() !== 'city') + Number(this.list.sort() !== DEFAULT_SORT),
  );

  protected readonly groups = computed<SerataGroup[]>(() => {
    const now = this.list.now();
    const halloween = this.list.halloween();
    return this.list.groups().map((group) => ({
      night: group.night,
      heading: group.heading,
      rows: group.items.map((item) => this.toRow(item, now, halloween)),
    }));
  });

  /** All the days and nothing tonight: tonight's heading stays, saying so, over the next nights. */
  protected readonly quietTonight = computed(() => {
    const now = this.list.now();
    const tonight = nightOf(now);
    const groups = this.groups();
    if (this.filters.range() !== 'all' || !groups.length || groups[0].night === tonight) return null;
    return nightHeading(tonight, now);
  });

  protected selectCity(event: Event): void {
    this.list.cityId.set(Number((event.target as HTMLSelectElement).value));
  }

  /** "Azzera": back to how the tab opens. */
  protected resetFilters(): void {
    this.list.area.set('city');
    this.list.sort.set(DEFAULT_SORT);
  }

  private toRow({ event }: NightsListItem, now: number, halloween: boolean): SerataRow {
    return {
      id: event.id,
      title: event.title,
      start: formatClock(event.startAt),
      live: isLiveAt(event, now),
      place: event.venueName ?? addressTown(event.address),
      flyerUrl: event.flyerUrl,
      eventType: event.eventType,
      pricing: event,
      going: event.goingCount,
      goingMe: this.list.isGoing(event.id),
      halloween: halloween && isHalloweenEvent(event),
    };
  }
}
