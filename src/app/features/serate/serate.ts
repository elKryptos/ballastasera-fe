import { NgTemplateOutlet } from '@angular/common';
import {
  AnimationCallbackEvent,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { EventCardDto } from '../../core/models/event.model';
import { EventsService } from '../../core/services/events.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { SeasonService } from '../../core/services/season.service';
import { ToastService } from '../../core/services/toast.service';
import {
  DAY_MS,
  capitalize,
  eventNight,
  isHalloweenEvent,
  nightOf,
  nightTitle,
  rangeFirstNight,
} from '../../core/utils/event-filters';
import { nightPlace } from '../../core/utils/event-format';
import { friendsWho } from '../../core/utils/profile-view';
import { reducedMotion } from '../../core/utils/reduced-motion';
import { AttendeesSheet, reopenAttendees } from '../../shared/attendees-sheet/attendees-sheet';
import { AuthModal } from '../../shared/auth-modal/auth-modal';
import { CityChip } from '../../shared/city-picker/city-chip/city-chip';
import { ContributeBarState } from '../../shared/contribute-bar/contribute-bar-state';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { EventFiltersDialog } from '../../shared/event-filters/event-filters-dialog';
import { MissingNightCard } from '../../shared/missing-night-card/missing-night-card';
import { TabBarState } from '../../shared/navbar/tab-bar-state';
import { ListSort, NightsList, provideNightsList } from '../../shared/nights-list/nights-list';
import { SortChoice } from '../../shared/nights-list/sort-choice';
import { NataleLights, NataleSnow } from '../../shared/season/natale';
import { InviteSheet } from '../event-details/invite-sheet/invite-sheet';
import { DayStrip, StripDay } from './day-strip/day-strip';
import { foldAway } from './fold-away';
import { NEXT_NIGHT_FOLD, NextNight } from './next-night/next-night';
import { NightActions } from './night-actions/night-actions';
import { NightPanel } from './night-panel/night-panel';
import { NightSignIn, resumePendingNight } from './pending-night';
import { SwipeCoach } from './swipe-coach';
import { SwipeRow } from './swipe-row/swipe-row';

/** How the Serate tab opens: the whole city, the most popular nights of each day first. */
const DEFAULT_SORT: ListSort = 'popular';
/** Names in the "Ci vanno anche…" toast, before "e altri N". */
const TOAST_FRIENDS = 2;
/** How long the page moves for a Ci vado just said: longer than what opens last, the panel's
 * .after-open (night-card.css: 870 ms with its delay), which would be cut short. */
const TOGGLED_MS = 1200;
/** From this width of the page (@5xl), the list and the night picked beside it. */
const WIDE_PX = 1024;
/** Scrolled this far down in one go, the bottom bar steps aside; this far up, it's back. */
const MENU_STEP_PX = 28;
/** Near the top, the bottom bar is always there. */
const MENU_TOP_PX = 60;
/** A scroll the page makes itself (a day, a row brought into view) is let to end before the page follows the
 * finger again: the day it marks, the bottom bar. A row opening takes 320ms (SwipeRow) before its own
 * scroll into view starts, hence the room. */
const OWN_SCROLL_MS = 1300;
/** The «+» says «Segnala» this far past the line of Milano and Filtri, under the top bar. */
const PASSED_MARGIN = '-48px 0px 0px 0px';

/**
 * The Serate tab (/serate), v2 (docs/serate-v2.md, canvas «Serate v2», proposta A): where to dance, at a
 * glance. On top the city and Filtri, then the days (DayStrip): every day the city's nights reach, a dot
 * each night; a tap goes to it, nothing filtered. The nights day by day, the most popular first, each a row
 * to slide (SwipeRow): right for Ci vado, left for Mi piace, held for the quick actions (NightActions); or
 * its own «Ci vado» and ♥. A tap opens it there, one at a time (NightCard); beside the list on a desktop,
 * the night picked in a panel (NightPanel). «Ci vai», the soonest night the visitor goes to, floats over the
 * bottom bar, which steps aside while the list scrolls down; on a desktop it's in the title's line. The
 * search is NightsList, shared with the Lista (/lista), here over all its days (allDays): /lista and the map
 * keep theirs.
 */
@Component({
  selector: 'app-serate',
  imports: [
    AttendeesSheet,
    AuthModal,
    CityChip,
    DayStrip,
    EventFiltersDialog,
    InviteSheet,
    MissingNightCard,
    NataleLights,
    NgTemplateOutlet,
    NataleSnow,
    NextNight,
    NightActions,
    NightPanel,
    SidebarPushDirective,
    SortChoice,
    SwipeRow,
  ],
  templateUrl: './serate.html',
  providers: [provideNightsList({ mapFilters: false, sort: DEFAULT_SORT, allDays: true }), SwipeCoach],
  // overflow-clip: a row's Ci vado reward flies out of it (GoBurst's sparks, fireworks, rain), past the
  // page's edges by the last rows; clipped here it never widens nor lengthens the page for a moment,
  // which on a phone shook the bottom bar. Clip, not hidden: no scroll container, sticky still works.
  host: { class: 'block min-h-dvh overflow-clip bg-ground text-(--ev-text)' },
})
export class Serate {
  /** Natale's snow behind the page and its lights over the city (shared/season), only in its season. */
  protected readonly natale = inject(SeasonService).natale;
  protected readonly list = inject(NightsList);
  protected readonly coach = inject(SwipeCoach);
  private readonly events = inject(EventsService);
  private readonly toasts = inject(ToastService);
  private readonly contribute = inject(ContributeBarState);
  private readonly tabBar = inject(TabBarState);
  /** The bottom bar out of the way: «Ci vai» steps down with it. */
  protected readonly menuAway = this.tabBar.away.asReadonly();
  private readonly flags = inject(FeatureFlagService);
  private readonly socialEnabled = this.flags.isEnabled(FEATURE_FLAGS.social);
  protected readonly contributeEnabled = this.flags.isEnabled(FEATURE_FLAGS.communitySubmissions);

  protected readonly filtersOpen = signal(false);
  protected readonly signIn = new NightSignIn();
  /** The night whose quick actions are open (held down), and the one being invited to. */
  protected readonly actionsEvent = signal<EventCardDto | null>(null);
  protected readonly actionsOpen = signal(false);
  protected readonly inviteEvent = signal<EventCardDto | null>(null);
  protected readonly inviteOpen = signal(false);
  /** «Chi ci va» (the row's faces, the card, or the quick actions): whose people are open. */
  protected readonly peopleEvent = signal<EventCardDto | null>(null);
  protected readonly peopleOpen = signal(false);
  protected readonly showsPeople = this.flags.isEnabled(FEATURE_FLAGS.dancerProfile);
  protected readonly placeOf = nightPlace;

  /** The list and the panel side by side (the page at least WIDE_PX wide), else rows that open. */
  protected readonly wide = signal(false);
  /** A phone's row open (one at a time; none on the way in, as the user asked), and the night picked for a
   * desktop's panel (null: the first). */
  protected readonly openId = signal<string | null>(null);
  private readonly pickedId = signal<string | null>(null);
  /** The day the list is at, for the strip: the first, until the list scrolls. */
  private readonly activeNight = signal<number | null>(null);
  protected readonly stripActive = computed(() => this.activeNight() ?? this.stripDays()[0]?.night ?? null);

  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');
  private readonly head = viewChild<ElementRef<HTMLElement>>('head');

  /** On the Filtri button and for "Azzera": what differs from how the tab opens. */
  protected readonly filterCount = computed(() => Number(this.list.sort() !== DEFAULT_SORT));

  private readonly items = computed(() => this.list.groups().flatMap((group) => group.items));

  /** The list's days, each with its title (name, date, weekday for its colour) and its count. Tonight
   * stays, empty, saying so, over the next nights. */
  protected readonly days = computed(() => {
    const now = this.list.now();
    return this.list.groups().map((group) => ({
      ...group,
      title: nightTitle(group.night, now),
      count: `${group.items.length} ${group.items.length === 1 ? 'serata' : 'serate'}`,
    }));
  });
  protected readonly quietTonight = computed(() => {
    const now = this.list.now();
    const groups = this.list.groups();
    if (!groups.length || groups[0].night === nightOf(now)) return null;
    return nightTitle(nightOf(now), now);
  });

  /** The strip: from tonight to the last night the backend gave, the days in between too. */
  protected readonly stripDays = computed<StripDay[]>(() => {
    const last = this.list.lastNight();
    if (last === null) return [];
    const tonight = nightOf(this.list.now());
    const counts = new Map(this.list.groups().map((group) => [group.night, group.items.length]));
    const days: StripDay[] = [];
    for (let night = tonight; night <= last; night++) {
      const date = new Date(night * DAY_MS);
      const weekday = capitalize(date.toLocaleDateString('it-IT', { weekday: 'long', timeZone: 'UTC' }));
      const count = counts.get(night) ?? 0;
      const month = date.toLocaleDateString('it-IT', { month: 'long', timeZone: 'UTC' });
      days.push({
        night,
        name: night === tonight ? 'Oggi' : weekday.slice(0, 3),
        num: date.getUTCDate(),
        weekday: date.getUTCDay(),
        count,
        label: `${night === tonight ? 'Oggi, ' : ''}${weekday} ${date.getUTCDate()} ${month}, ${
          count ? `${count} ${count === 1 ? 'serata' : 'serate'}` : 'nessuna serata'
        }`,
      });
    }
    return days;
  });

  /** The panel's night: the one picked, while it's in the list; else the first. */
  protected readonly panelNight = computed(() => {
    const items = this.items();
    const id = this.pickedId();
    return items.find((item) => item.event.id === id)?.event ?? items[0]?.event ?? null;
  });

  /** The night whose Ci vado was just said or taken back, for as long as the page moves for it (the desktop's
   * «Ci vai» and what follows Ci vado in the panel). Loaded with the page, they're just there. */
  protected readonly toggled = signal<string | null>(null);
  private toggledTimer: ReturnType<typeof setTimeout> | undefined;

  private ownScrollUntil = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    // The sbirciata, once the first rows are in: on that change only, not on every tick of the list.
    const hasRows = computed(() => this.list.groups().length > 0);
    effect(() => {
      if (hasRows()) untracked(() => this.coach.peekOnVisit());
    });
    // A ?quando= link: to the first of those nights, once the list is in (Halloween's first among them).
    effect(() => {
      const range = this.list.wantedRange();
      const days = this.stripDays();
      if (!range || !days.length) return;
      untracked(() => {
        this.list.wantedRange.set(null);
        const first = rangeFirstNight(range, this.list.now());
        const day = days.find((d) => d.count && first !== null && d.night >= first);
        if (day) afterNextRenderOnce(() => this.goTo(day.night));
      });
    });
    // Back from someone's page opened from «Chi ci va»: the list again, once its night is here.
    if (this.showsPeople) {
      reopenAttendees(
        (id) => this.items().find((item) => item.event.id === id)?.event,
        (night) => this.openPeople(night),
      );
    }
    // Back from signing in for a row's Ci vado or Mi piace: done now, without sliding it again.
    resumePendingNight();

    // The page's width as its container query (@5xl) sees it, read from the live layout: whether the list
    // has the panel beside it. Watched on <main> as it is now (the dev server's hot reload can rebuild it), and
    // on each resize of the window; while it isn't laid out yet (0 wide), measured again on the next frames.
    effect((onCleanup) => {
      const main = this.main().nativeElement;
      if (typeof ResizeObserver !== 'function') return;
      let tries = 0;
      let measuring = 0;
      const measure = () => {
        measuring = 0;
        const style = getComputedStyle(main);
        const width = main.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        if (width > 0) this.wide.set(width >= WIDE_PX);
        else if (tries++ < 120) measuring = requestAnimationFrame(measure);
      };
      const remeasure = () => {
        tries = 0;
        cancelAnimationFrame(measuring);
        measure();
      };
      const resize = new ResizeObserver(remeasure);
      resize.observe(main);
      window.addEventListener('resize', remeasure, { passive: true });
      onCleanup(() => {
        resize.disconnect();
        cancelAnimationFrame(measuring);
        window.removeEventListener('resize', remeasure);
      });
    });
    // The «+» says «Segnala» once Milano and Filtri have gone under the top bar.
    effect((onCleanup) => {
      const head = this.head()?.nativeElement;
      if (!head || typeof IntersectionObserver !== 'function') return;
      const passed = new IntersectionObserver(([entry]) => this.contribute.passed.set(!entry.isIntersecting), {
        rootMargin: PASSED_MARGIN,
      });
      passed.observe(head);
      onCleanup(() => passed.disconnect());
    });

    afterNextRender(() => {
      let frame = 0;
      let lastY = window.scrollY;
      let travel = 0;
      const onScroll = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const y = window.scrollY;
          const own = Date.now() < this.ownScrollUntil;
          this.followDay(own);
          // The bottom bar: away after MENU_STEP_PX down, back after as many up, at the top, at the end.
          const delta = y - lastY;
          lastY = y;
          const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 2;
          if (y < MENU_TOP_PX || atEnd) {
            travel = 0;
            this.tabBar.away.set(false);
            return;
          }
          if (own) return;
          travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
          if (travel > MENU_STEP_PX) this.tabBar.away.set(true);
          else if (travel < -MENU_STEP_PX) this.tabBar.away.set(false);
        });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      destroyRef.onDestroy(() => {
        cancelAnimationFrame(frame);
        window.removeEventListener('scroll', onScroll);
      });
    });
    destroyRef.onDestroy(() => {
      clearTimeout(this.toggledTimer);
      this.tabBar.away.set(false);
      this.contribute.passed.set(false);
    });
  }

  /** A phone's row tapped: open, or closed if it was. The row brings itself into view (SwipeRow). */
  protected toggleOpen(event: EventCardDto): void {
    this.ownScroll();
    this.openId.update((id) => (id === event.id ? null : event.id));
  }

  /** A desktop's row picked: into the panel. */
  protected pick(event: EventCardDto): void {
    this.pickedId.set(event.id);
  }

  /** «Ci vai» tapped: that night open (or in the panel), its day in view. */
  protected openNext(event: EventCardDto): void {
    if (this.wide()) {
      this.pick(event);
      this.goTo(eventNight(event, this.list.now()), event.id);
      return;
    }
    this.ownScroll();
    if (this.openId() === event.id) this.revealRow(event.id);
    else this.openId.set(event.id);
  }

  /** The desktop's «Ci vai» on its way out: folded away if its Ci vado was just taken back. */
  protected foldNext(event: AnimationCallbackEvent): void {
    foldAway(event, this.toggled() !== null, NEXT_NIGHT_FOLD);
  }

  /** A day of the strip: the list scrolls to it, under the strip. */
  protected goTo(night: number, rowId: string | null = null): void {
    const target = rowId === null ? null : this.rowElement(rowId);
    const section = target ?? document.getElementById(`serate-night-${night}`);
    if (!section) return;
    this.activeNight.set(night);
    this.ownScroll();
    const top = section.getBoundingClientRect().top + window.scrollY - this.stripBottom() - 8;
    window.scrollTo({ top: Math.max(0, top), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  /** An empty day's «+»: «Segnala» with that day (the desktop's «Segnala»: any day). */
  protected addOn(night: number | null): void {
    this.contribute.openSheet(night);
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
    this.ownScroll();
    if (!this.list.toggleGoing(event.id)) {
      this.signIn.askFor({ kind: 'going', eventId: event.id, title: event.title });
      return;
    }
    this.toggled.set(event.id);
    clearTimeout(this.toggledTimer);
    this.toggledTimer = setTimeout(() => this.toggled.set(null), TOGGLED_MS);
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
    if (!this.list.toggleLike(event.id)) this.signIn.askFor({ kind: 'like', eventId: event.id, title: event.title });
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

  /** The day the list is at: the last whose block has reached the strip's bottom; at the page's end, the
   * last day. While the page scrolls itself to a day, that day stays marked. */
  private followDay(own: boolean): void {
    if (own) return;
    const sections = this.main().nativeElement.querySelectorAll<HTMLElement>('[data-night]');
    if (!sections.length) return;
    const line = this.stripBottom() + 12;
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    let night = Number(sections[0].dataset['night']);
    if (atEnd) night = Number(sections[sections.length - 1].dataset['night']);
    else for (const section of sections) if (section.getBoundingClientRect().top <= line) night = Number(section.dataset['night']);
    if (night !== this.activeNight()) this.activeNight.set(night);
  }

  /** Where the strip ends once stuck: its own sticky top and its height (under Natale's lights too). */
  private stripBottom(): number {
    const strip = this.strip()?.nativeElement;
    if (!strip) return 0;
    return (parseFloat(getComputedStyle(strip).top) || 0) + strip.offsetHeight;
  }

  private rowElement(id: string): HTMLElement | null {
    return this.main().nativeElement.querySelector<HTMLElement>(`[data-row="${id}"]`);
  }

  private revealRow(id: string): void {
    this.rowElement(id)?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  /** The page is about to scroll by itself: not the finger, so the bottom bar and the strip don't follow. */
  private ownScroll(): void {
    this.ownScrollUntil = Date.now() + OWN_SCROLL_MS;
  }
}

/** Once the list is drawn: in a test or on the server, nothing to scroll. */
function afterNextRenderOnce(run: () => void): void {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
}
