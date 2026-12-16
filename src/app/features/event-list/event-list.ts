import { Component, DestroyRef, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EVENT_TYPE_LABELS } from '../../core/config/map-pins';
import { DanceStyleDto } from '../../core/models/dance-style.model';
import { EventSubmitterDto, EventType } from '../../core/models/event.model';
import { DanceStylesService } from '../../core/services/dance-styles.service';
import { EventFiltersService } from '../../core/services/event-filters.service';
import { addressPrimary, addressTown, formatClock, isLiveAt, Pricing } from '../../core/utils/event-format';
import { isHalloweenEvent } from '../../core/utils/event-filters';
import { SpecialNightBadge, specialNightBadge } from '../../core/utils/special-night';
import { formatDistance } from '../../core/utils/geo';
import { facesSeenBy, injectOwnFace } from '../../core/utils/going-faces';
import { AuthModal } from '../../shared/auth-modal/auth-modal';
import { CityChip } from '../../shared/city-picker/city-chip/city-chip';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { ActiveChip, ActiveFilterChips, FiltersButton, filterChips } from '../../shared/event-filters/active-filters';
import { DateRangeChips } from '../../shared/event-filters/date-range-chips';
import { EventFiltersDialog } from '../../shared/event-filters/event-filters-dialog';
import { EventPinIcon } from '../../shared/event-filters/pin-icons';
import { ViewSwitch } from '../../shared/event-filters/view-switch';
import { EventPlace } from '../../shared/event-place/event-place';
import { EventPrice } from '../../shared/event-price/event-price';
import { GoingFaces } from '../../shared/going-faces/going-faces';
import { ListSort, NightsList, NightsListItem, SORTS, provideNightsList } from '../../shared/nights-list/nights-list';
import { SortChoice } from '../../shared/nights-list/sort-choice';
import { LiveBadge } from '../../shared/live-badge/live-badge';
import { SpecialNightPill } from '../../shared/special-night-pill/special-night-pill';
import { CommunityMark } from '../../shared/community-mark/community-mark';
import { SeasonService } from '../../core/services/season.service';
import { NataleSnow } from '../../shared/season/natale';
import { ContributeBar } from '../../shared/contribute-bar/contribute-bar';
import { MissingNightCard } from '../../shared/missing-night-card/missing-night-card';

/** One card, already formatted for the template. */
interface ListRow {
  id: string;
  title: string;
  /** When it starts: the one time shown (the end never is, see isLiveAt). */
  start: string;
  /** On right now: the card wears the LIVE badge. */
  live: boolean;
  /** "Discoteca · 2,4 km". */
  meta: string;
  /** No flyer: the type's pin stands in, as on the map's card. */
  flyerUrl: string | null;
  eventType: EventType;
  venue: string | null;
  address: string;
  town: string | null;
  styles: string[];
  pricing: Pricing;
  going: number;
  goingAvatars: readonly string[] | undefined;
  /** The visitor goes: the ✓ button is pressed. */
  goingMe: boolean;
  likes: number;
  liked: boolean;
  /** Named for Halloween, among the Halloween nights: first, in pumpkin. */
  halloween: boolean;
  /** A special night (a congress): the card ringed in its pin's gradient, its kind and days in a
   * pill ("Congresso · 12–14 dic"), so it reads as the big one without the map beside it. */
  special: SpecialNightBadge | null;
  /** Who proposed it (D17): «Segnalata da …» on the card. */
  submittedBy: EventSubmitterDto | null;
}

/** How the list opens: the most popular first, each night, as the Serate tab. */
const DEFAULT_SORT: ListSort = 'popular';

interface ListGroup {
  night: number;
  heading: string;
  rows: ListRow[];
}

/**
 * /lista, the map's Lista (Mappa | Lista): the same search as the map, as a list of big cards grouped
 * by night, under the map's own toolbar (the city, Mappa | Lista, Filtri and the days, the active
 * chips): the days, styles, type and price are shared with /mappa (EventFiltersService); the order (in
 * Filtri, the most popular first by default) is the list's. No "how far": the city is the area. The
 * search itself is NightsList, which the Serate tab shares in its compact form.
 */
@Component({
  selector: 'app-event-list',
  imports: [RouterLink, ActiveFilterChips, AuthModal, CityChip, FiltersButton, SidebarPushDirective, DateRangeChips, EventFiltersDialog, EventPinIcon, EventPlace, EventPrice, GoingFaces, LiveBadge, NataleSnow, SortChoice, SpecialNightPill, ViewSwitch, CommunityMark, ContributeBar, MissingNightCard],
  templateUrl: './event-list.html',
  providers: [provideNightsList({ mapFilters: true, sort: DEFAULT_SORT })],
  host: { class: 'block min-h-dvh bg-ground text-(--ev-text)' },
})
export class EventList {
  private readonly destroyRef = inject(DestroyRef);
  /** Natale's snow behind the list (shared/season), only in its season. No lights over the search: it's the
   * map's toolbar, and Mappa | Lista only swaps what's below it. */
  protected readonly natale = inject(SeasonService).natale;
  protected readonly list = inject(NightsList);
  private readonly filters = inject(EventFiltersService);

  protected readonly defaultSort = DEFAULT_SORT;
  protected readonly danceStyles = signal<DanceStyleDto[]>([]);
  protected readonly filtersOpen = signal(false);
  protected readonly authOpen = signal(false);
  private readonly ownFace = injectOwnFace();

  /** The active filters, one chip each, as the map's toolbar has them, and the order when it isn't
   * the default (it's in Filtri now, so it shows and counts as one, as on /serate). */
  protected readonly chips = computed<ActiveChip[]>(() => {
    const sort = SORTS.find((option) => option.value === this.list.sort());
    const sortChip = sort && sort.value !== DEFAULT_SORT
      ? [{ key: 'sort', label: `Per ${sort.label.toLowerCase()}`, remove: () => this.list.sort.set(DEFAULT_SORT) }]
      : [];
    return [...sortChip, ...filterChips(this.filters)];
  });

  protected readonly groups = computed<ListGroup[]>(() => {
    const now = this.list.now();
    const halloween = this.list.halloween();
    return this.list.groups().map((group) => ({
      night: group.night,
      heading: group.heading,
      rows: group.items.map((item) => this.toRow(item, now, halloween)),
    }));
  });

  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      inject(DanceStylesService)
        .getDanceStyles()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: (styles) => this.danceStyles.set(styles), error: () => this.danceStyles.set([]) });
    }
  }

  protected selectCity(event: Event): void {
    this.list.cityId.set(Number((event.target as HTMLSelectElement).value));
  }

  /** "Ci vado" straight from the card, as on the map's: signed out, the sign-in instead. */
  protected toggleGoing(eventId: string): void {
    if (!this.list.toggleGoing(eventId)) this.authOpen.set(true);
  }

  protected toggleLike(eventId: string): void {
    if (!this.list.toggleLike(eventId)) this.authOpen.set(true);
  }

  private toRow({ event, km }: NightsListItem, now: number, halloween: boolean): ListRow {
    const goingMe = this.list.isGoing(event.id);
    const special = specialNightBadge(event);
    return {
      id: event.id,
      title: event.title,
      start: formatClock(event.startAt),
      live: isLiveAt(event, now),
      // A special night's kind is in its pill.
      meta: [special ? null : EVENT_TYPE_LABELS[event.eventType], km !== null ? formatDistance(km) : null]
        .filter(Boolean)
        .join(' · '),
      special,
      flyerUrl: event.flyerUrl,
      eventType: event.eventType,
      venue: event.venueName,
      address: addressPrimary(event.address),
      town: addressTown(event.address),
      styles: event.danceStyles,
      pricing: event,
      going: event.goingCount,
      goingAvatars: facesSeenBy(event.goingAvatars, this.ownFace(), goingMe),
      goingMe,
      likes: event.likesCount,
      liked: this.list.isLiked(event.id),
      halloween: halloween && isHalloweenEvent(event),
      submittedBy: event.submittedBy,
    };
  }
}
