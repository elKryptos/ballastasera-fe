import { Component, DestroyRef, PLATFORM_ID, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { map, switchMap, tap } from 'rxjs';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { EventCardDto } from '../../core/models/event.model';
import { AuthService } from '../../core/services/auth.service';
import { CitiesService } from '../../core/services/cities.service';
import { CityEventsService } from '../../core/services/city-events.service';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { EventsService } from '../../core/services/events.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { SeoService } from '../../core/services/seo.service';
import { ToastService } from '../../core/services/toast.service';
import { capitalize, nightDate, nightOf, nightOn } from '../../core/utils/event-filters';
import { nightPlace } from '../../core/utils/event-format';
import { nightsStructuredData } from '../../core/utils/event-structured-data';
import { friendsWho } from '../../core/utils/profile-view';
import { AttendeesSheet } from '../../shared/attendees-sheet/attendees-sheet';
import { AuthModal } from '../../shared/auth-modal/auth-modal';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { InviteSheet } from '../event-details/invite-sheet/invite-sheet';
import { NightActions } from '../serate/night-actions/night-actions';
import { PendingNight, pendingNightSignInText, rememberPendingNight, resumePendingNight } from '../serate/pending-night';
import { SwipeCoach } from '../serate/swipe-coach';
import { SwipeRow } from '../serate/swipe-row/swipe-row';

/** The page's path: the words people search for, with no year, so it's the same page every
 * December and keeps what it's earned on Google. */
export const HOLIDAYS_PATH = 'capodanno-latino-milano';

/** The rows' clock: their LIVE badge and "dalle 22:00" move on by themselves. */
const CLOCK_TICK_MS = 60_000;
/** Names in the "Ci vanno anche…" toast, before "e altri N". */
const TOAST_FRIENDS = 2;

interface HolidayNight {
  night: number;
  heading: string;
  events: EventCardDto[];
}

/** The holidays a page is for: the Capodanno coming (or, in the first days of January, the one
 * just gone) and the nights around it, a little before Christmas to the Epiphany. */
function holidaySeason(now: number): { year: number; newYearsEve: number; first: number; last: number } {
  const today = new Date(now);
  // "Capodanno 2027" is the night of 31 December 2026: in January it's the one just gone.
  const year = today.getMonth() === 0 ? today.getFullYear() : today.getFullYear() + 1;
  return {
    year,
    newYearsEve: nightOn(year - 1, 11, 31),
    first: nightOn(year - 1, 11, 20),
    last: nightOn(year, 0, 6),
  };
}

/**
 * /capodanno-latino-milano: where to dance salsa and bachata on New Year's Eve in Milano and
 * around it, and the other nights of the holidays. A page of its own for Google: "capodanno latino
 * milano" is the year's biggest search for these nights, and the home's own words are about any
 * night. Rendered on the server (app.routes.server.ts), so a crawler gets the nights themselves.
 *
 * The nights are the Serate tab's rows (SwipeRow), with all they do there: slide right for Ci vado
 * and its reward, left for Mi piace, hold for the quick actions, tap to open the night — and how to
 * do it taught the same way (SwipeCoach). Signed out, the sign-in keeps what was tried for after it.
 */
@Component({
  selector: 'app-holidays',
  imports: [RouterLink, SidebarPushDirective, SwipeRow, AuthModal, NightActions, AttendeesSheet, InviteSheet],
  templateUrl: './holidays.html',
  providers: [SwipeCoach],
  // overflow-clip: a row's Ci vado reward flies out of it, past the page's edges (see Serate).
  host: { class: 'block min-h-dvh overflow-clip bg-ground text-(--ev-text)' },
})
export class Holidays {
  private readonly seo = inject(SeoService);
  private readonly cityEvents = inject(CityEventsService);
  private readonly engagement = inject(EventEngagementService);
  private readonly eventsService = inject(EventsService);
  private readonly toasts = inject(ToastService);
  private readonly socialEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.social);
  protected readonly showsPeople = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.dancerProfile);
  protected readonly coach = inject(SwipeCoach);

  private readonly season = holidaySeason(Date.now());
  protected readonly year = this.season.year;
  protected readonly now = signal(Date.now());
  protected readonly failed = signal(false);
  private readonly cityId = signal<number | null>(null);
  /** The city's nights, from the cache every list shares: a Ci vado here moves its count there too. */
  private readonly events = computed(() => {
    const id = this.cityId();
    const entry = id === null ? undefined : this.cityEvents.entries().get(id);
    return entry ? [...entry.events].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt)) : null;
  });
  protected readonly loading = computed(() => this.events() === null && !this.failed());

  /** The nights of the 31st, earliest first. */
  protected readonly newYearsEve = computed(() =>
    (this.events() ?? []).filter((event) => nightOf(Date.parse(event.startAt)) === this.season.newYearsEve),
  );

  /** The other nights of the holidays, night by night. */
  protected readonly otherNights = computed<HolidayNight[]>(() => {
    const byNight = new Map<number, EventCardDto[]>();
    for (const event of this.events() ?? []) {
      const night = nightOf(Date.parse(event.startAt));
      if (night === this.season.newYearsEve || night < this.season.first || night > this.season.last) continue;
      byNight.set(night, [...(byNight.get(night) ?? []), event]);
    }
    return [...byNight.entries()]
      .sort(([a], [b]) => a - b)
      .map(([night, events]) => ({ night, heading: capitalize(nightDate(night, 'long')), events }));
  });

  /** The first row of the page, the one the sbirciata slides. */
  private readonly firstId = computed(() => this.newYearsEve()[0]?.id ?? this.otherNights()[0]?.events[0]?.id ?? null);

  /** The 31st is behind us: the page says so and points to tonight's nights instead. */
  protected readonly over = nightOf(Date.now()) > this.season.newYearsEve;

  /** In the browser, once the page is up: the coaching pill reads localStorage, which the server
   * can't, so it shows from here on rather than disagree with the server's markup. */
  protected readonly inBrowser = signal(false);

  protected readonly authOpen = signal(false);
  protected readonly authText = signal<string | null>(null);
  protected readonly actionsEvent = signal<EventCardDto | null>(null);
  protected readonly actionsOpen = signal(false);
  protected readonly inviteEvent = signal<EventCardDto | null>(null);
  protected readonly inviteOpen = signal(false);
  protected readonly peopleEvent = signal<EventCardDto | null>(null);
  protected readonly peopleOpen = signal(false);
  protected readonly placeOf = nightPlace;

  constructor() {
    const year = this.year;
    const path = `/${HOLIDAYS_PATH}`;
    const heading = `Capodanno latino a Milano ${year}`;
    this.seo.set(
      {
        title: `${heading}: serate di salsa e bachata`,
        description: `Dove ballare a Capodanno ${year} a Milano e provincia: le serate di salsa, bachata e reggaeton del 31 dicembre, con orari, prezzi e locali. Aggiornate ogni giorno.`,
      },
      path,
    );

    // The 31st's nights as data too (an ItemList of DanceEvents), for Google's events results: set
    // once they're in, on the server as well, so the page goes out with them.
    effect(() => {
      const nights = this.newYearsEve();
      if (!nights.length) return;
      this.seo.setStructuredData(
        nightsStructuredData(
          { name: `${heading}: le serate del 31 dicembre`, path },
          nights,
          'Milano',
        ),
      );
    });

    inject(CitiesService)
      .getCities()
      .pipe(
        map((list) => list.find((city) => city.slug === 'milano') ?? list[0]),
        tap((city) => this.cityId.set(city.id)),
        switchMap((city) => this.cityEvents.load(city)),
      )
      .subscribe({ error: () => this.failed.set(true) });

    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      // Which rows are already Ci vado and Mi piace, in one request each.
      if (inject(AuthService).isAuthenticated()) {
        this.engagement.syncAllLikes();
        this.engagement.syncAllGoing();
      }
      const clock = setInterval(() => this.now.set(Date.now()), CLOCK_TICK_MS);
      inject(DestroyRef).onDestroy(() => clearInterval(clock));
    }
    afterNextRender(() => this.inBrowser.set(true));

    // The sbirciata, once the first rows are in and the page is the browser's.
    const ready = computed(() => this.inBrowser() && this.firstId() !== null);
    effect(() => {
      if (ready()) untracked(() => this.coach.peekOnVisit());
    });

    // Back from signing in for a row's Ci vado or Mi piace: done now, without sliding it again.
    resumePendingNight();
  }

  protected isGoing(event: EventCardDto): boolean {
    return this.engagement.isGoing(event.id);
  }

  protected isLiked(event: EventCardDto): boolean {
    return this.engagement.isLiked(event.id);
  }

  protected peekOf(event: EventCardDto): number {
    return event.id === this.firstId() ? this.coach.peek() : 0;
  }

  /** Ci vado, or no longer: signed out, the sign-in instead. The row's own reward says it; a toast
   * only for the friends going too. */
  protected toggleGoing(event: EventCardDto): void {
    this.coach.done();
    if (!this.engagement.toggleGoing(event.id)) {
      this.askSignIn({ kind: 'going', eventId: event.id, title: event.title });
      return;
    }
    if (!this.socialEnabled || !this.engagement.isGoing(event.id)) return;
    this.eventsService.getFriendsGoing(event.id).subscribe({
      next: (friends) => {
        if (friends.length) this.toasts.show(`Ci vanno anche ${friendsWho(friends, TOAST_FRIENDS)}.`);
      },
      error: () => undefined,
    });
  }

  protected toggleLike(event: EventCardDto): void {
    this.coach.done();
    if (!this.engagement.toggleLike(event.id)) this.askSignIn({ kind: 'like', eventId: event.id, title: event.title });
  }

  /** Signed out: the sign-in says what it's for, and the night is kept for after it. */
  private askSignIn(night: PendingNight): void {
    this.authText.set(pendingNightSignInText(night));
    rememberPendingNight(night);
    this.authOpen.set(true);
  }

  protected signInFromPeople(): void {
    this.authText.set(null);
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
