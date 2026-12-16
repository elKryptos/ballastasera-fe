import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { EventCardDto } from '../../core/models/event.model';
import { EventFiltersService } from '../../core/services/event-filters.service';
import { EventsService } from '../../core/services/events.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { ToastService } from '../../core/services/toast.service';
import { isHalloweenEvent, nightOf, nightTitle } from '../../core/utils/event-filters';
import { nightPlace } from '../../core/utils/event-format';
import { friendsWho } from '../../core/utils/profile-view';
import { InviteSheet } from '../event-details/invite-sheet/invite-sheet';
import { AttendeesSheet, reopenAttendees } from '../../shared/attendees-sheet/attendees-sheet';
import { AuthModal } from '../../shared/auth-modal/auth-modal';
import { CityChip } from '../../shared/city-picker/city-chip/city-chip';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { DateRangeChips } from '../../shared/event-filters/date-range-chips';
import { EventFiltersDialog } from '../../shared/event-filters/event-filters-dialog';
import { ListSort, NightsList, provideNightsList } from '../../shared/nights-list/nights-list';
import { SortChoice } from '../../shared/nights-list/sort-choice';
import { SeasonService } from '../../core/services/season.service';
import { NataleLights, NataleSnow } from '../../shared/season/natale';
import { ContributeBar } from '../../shared/contribute-bar/contribute-bar';
import { MissingNightCard } from '../../shared/missing-night-card/missing-night-card';
import { NextNight } from './next-night/next-night';
import { NightActions } from './night-actions/night-actions';
import { PendingNight, pendingNightSignInText, rememberPendingNight, resumePendingNight } from './pending-night';
import { SwipeCoach } from './swipe-coach';
import { SwipeRow } from './swipe-row/swipe-row';

/** How the Serate tab opens: the whole city, the most popular nights of each day first. */
const DEFAULT_SORT: ListSort = 'popular';
/** Names in the "Ci vanno anche…" toast, before "e altri N". */
const TOAST_FRIENDS = 2;

/**
 * The Serate tab (/serate, canvas "Menu rivisto", proposta B, and its Prova): where to dance, at a
 * glance. The soonest night the visitor goes to on top («Ci vai»), then the city's nights day by day,
 * the most popular first, each a row to slide (SwipeRow): right for Ci vado, with its chips after,
 * left for Mi piace, held for the quick actions (NightActions). Few filters of its own:
 * the city, how far, the order — the days shared with the map. Styles, type and price are the map's,
 * and its Lista's (/lista): not applied here. The search is NightsList, shared with that Lista.
 */
@Component({
  selector: 'app-serate',
  imports: [
    AttendeesSheet,
    AuthModal,
    ContributeBar,
    MissingNightCard,
    CityChip,
    SidebarPushDirective,
    DateRangeChips,
    EventFiltersDialog,
    InviteSheet,
    NataleLights,
    NataleSnow,
    NgTemplateOutlet,
    SortChoice,
    NextNight,
    NightActions,
    SwipeRow,
  ],
  templateUrl: './serate.html',
  providers: [provideNightsList({ mapFilters: false, sort: DEFAULT_SORT }), SwipeCoach],
  // overflow-clip: a row's Ci vado reward flies out of it (GoBurst's sparks, fireworks, rain), past the
  // page's edges by the last rows; clipped here it never widens nor lengthens the page for a moment,
  // which on a phone shook the bottom bar. Clip, not hidden: no scroll container, sticky still works.
  host: { class: 'block min-h-dvh overflow-clip bg-ground text-(--ev-text)' },
})
export class Serate {
  /** Natale's snow behind the page and its lights over the title (shared/season), only in its season. */
  protected readonly natale = inject(SeasonService).natale;
  protected readonly list = inject(NightsList);
  protected readonly coach = inject(SwipeCoach);
  private readonly filters = inject(EventFiltersService);
  private readonly events = inject(EventsService);
  private readonly toasts = inject(ToastService);
  private readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);

  protected readonly filtersOpen = signal(false);
  protected readonly authOpen = signal(false);
  /** The sign-in's words: which night it's for, once a row asked for it. */
  protected readonly authText = signal<string | null>(null);
  /** The night whose quick actions are open (held down), and the one being invited to. */
  protected readonly actionsEvent = signal<EventCardDto | null>(null);
  protected readonly actionsOpen = signal(false);
  protected readonly inviteEvent = signal<EventCardDto | null>(null);
  protected readonly inviteOpen = signal(false);
  /** «Chi ci va» (the row's faces, or the quick actions): whose people are open. */
  protected readonly peopleEvent = signal<EventCardDto | null>(null);
  protected readonly peopleOpen = signal(false);
  protected readonly showsPeople = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.dancerProfile);
  protected readonly placeOf = nightPlace;

  /** On the Filtri button and for "Azzera": what differs from how the tab opens. */
  protected readonly filterCount = computed(() => Number(this.list.sort() !== DEFAULT_SORT));

  /** The list's days, each with its title (name, date, weekday for its colour) and its count. */
  protected readonly days = computed(() => {
    const now = this.list.now();
    return this.list.groups().map((group) => ({
      ...group,
      title: nightTitle(group.night, now),
      count: `${group.items.length} ${group.items.length === 1 ? 'serata' : 'serate'}`,
    }));
  });

  /** All the days and nothing tonight: tonight's block stays, saying so, over the next nights. */
  protected readonly quietTonight = computed(() => {
    const now = this.list.now();
    const tonight = nightOf(now);
    const groups = this.list.groups();
    if (this.filters.range() !== 'all' || !groups.length || groups[0].night === tonight) return null;
    return nightTitle(tonight, now);
  });

  constructor() {
    // The sbirciata, once the first rows are in: on that change only, not on every tick of the list.
    const hasRows = computed(() => this.list.groups().length > 0);
    effect(() => {
      if (hasRows()) untracked(() => this.coach.peekOnVisit());
    });
    // Back from someone's page opened from «Chi ci va»: the list again, once its night is here.
    if (this.showsPeople) {
      reopenAttendees(
        (id) => this.list.groups().flatMap((group) => group.items).find((item) => item.event.id === id)?.event,
        (night) => this.openPeople(night),
      );
    }
    // Back from signing in for a row's Ci vado or Mi piace: done now, without sliding it again.
    resumePendingNight();
  }

  protected selectCity(event: Event): void {
    this.list.cityId.set(Number((event.target as HTMLSelectElement).value));
  }

  /** "Azzera": back to how the tab opens. */
  protected resetFilters(): void {
    this.list.sort.set(DEFAULT_SORT);
  }

  /** Among the Halloween nights, one named for it: in pumpkin (season-halloween.css). */
  protected halloweenThemed(event: EventCardDto): boolean {
    return this.list.halloween() && isHalloweenEvent(event);
  }

  /** Ci vado, or no longer: signed out, the sign-in instead. Saying it, the row's own reward says it
   * (SwipeRow, GoBurst), and its button's pressed state to a screen reader: a toast only for what the
   * reward can't, the friends going too. */
  protected toggleGoing(event: EventCardDto): void {
    this.coach.done();
    if (!this.list.toggleGoing(event.id)) {
      this.askSignIn({ kind: 'going', eventId: event.id, title: event.title });
      return;
    }
    if (!this.socialEnabled || !this.list.isGoing(event.id)) return;
    this.events.getFriendsGoing(event.id).subscribe({
      next: (friends) => {
        if (friends.length) this.toasts.show(`Ci vanno anche ${friendsWho(friends, TOAST_FRIENDS)}.`);
      },
      // Nothing to add then: the reward has said it.
      error: () => undefined,
    });
  }

  protected toggleLike(event: EventCardDto): void {
    this.coach.done();
    if (!this.list.toggleLike(event.id)) this.askSignIn({ kind: 'like', eventId: event.id, title: event.title });
  }

  /** Signed out: the sign-in says what it's for, and the night is kept for after it (resumePendingNight). */
  private askSignIn(night: PendingNight): void {
    this.authText.set(pendingNightSignInText(night));
    rememberPendingNight(night);
    this.authOpen.set(true);
  }

  protected openActions(event: EventCardDto): void {
    this.coach.done();
    this.actionsEvent.set(event);
    this.actionsOpen.set(true);
  }

  protected openPeople(event: EventCardDto): void {
    this.actionsOpen.set(false);
    this.peopleEvent.set(event);
    this.peopleOpen.set(true);
  }

  protected openInvite(event: EventCardDto): void {
    this.inviteEvent.set(event);
    this.inviteOpen.set(true);
  }
}
