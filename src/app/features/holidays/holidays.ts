import { Component, DestroyRef, ElementRef, PLATFORM_ID, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { map, switchMap, tap } from 'rxjs';
import { EventCardDto } from '../../core/models/event.model';
import { AuthService } from '../../core/services/auth.service';
import { CitiesService } from '../../core/services/cities.service';
import { CityEventsService } from '../../core/services/city-events.service';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { SeoService } from '../../core/services/seo.service';
import { NightTitle, groupByNight, nightOf, nightOn, nightTitle } from '../../core/utils/event-filters';
import { nightsStructuredData } from '../../core/utils/event-structured-data';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { DayTitle } from '../serate/day-title';
import { NightPanel } from '../serate/night-panel/night-panel';
import { NightRows } from '../serate/night-rows';
import { NightSheets } from '../serate/night-sheets/night-sheets';
import { RowsPlaceholder } from '../serate/rows-placeholder';
import { SwipeCoach } from '../serate/swipe-coach';
import { SwipePill } from '../serate/swipe-pill';
import { SwipeRow } from '../serate/swipe-row/swipe-row';

/** The page's path: the words people search for, with no year, so it's the same page every
 * December and keeps what it's earned on Google. */
export const HOLIDAYS_PATH = 'capodanno-latino-milano';

/** The rows' clock: their LIVE badge and "dalle 22:00" move on by themselves. */
const CLOCK_TICK_MS = 60_000;

interface HolidayNight {
  night: number;
  title: NightTitle;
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
 * The nights are the Serate tab's (NightRows, SwipeRow, NightPanel), with all they do there: rows that open on
 * a phone, the night picked beside them on a desktop, the slide, the hold, the rewards and the sheets — and how
 * to do it taught the same way (SwipeCoach). Signed out, the sign-in keeps what was tried for after it.
 */
@Component({
  selector: 'app-holidays',
  imports: [DayTitle, NgTemplateOutlet, NightPanel, NightSheets, RouterLink, RowsPlaceholder, SidebarPushDirective, SwipePill, SwipeRow],
  templateUrl: './holidays.html',
  providers: [SwipeCoach, NightRows],
  // overflow-clip: a row's Ci vado reward flies out of it, past the page's edges (see Serate).
  host: { class: 'block min-h-dvh overflow-clip bg-ground text-(--ev-text)' },
})
export class Holidays {
  private readonly seo = inject(SeoService);
  private readonly cityEvents = inject(CityEventsService);
  private readonly engagement = inject(EventEngagementService);
  protected readonly coach = inject(SwipeCoach);
  /** Its rows: which is open or picked, what they do and the sheets they open. */
  protected readonly rows = inject(NightRows);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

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

  protected readonly newYearsEveTitle = computed<NightTitle>(() => ({
    ...nightTitle(this.season.newYearsEve, this.now()),
    name: 'La notte del 31 dicembre',
    date: '',
  }));

  /** The other nights of the holidays, night by night. */
  protected readonly otherNights = computed<HolidayNight[]>(() => {
    const now = this.now();
    const { newYearsEve, first, last } = this.season;
    return groupByNight(this.events() ?? [], (event) => nightOf(Date.parse(event.startAt)))
      .filter(({ night }) => night !== newYearsEve && night >= first && night <= last)
      .map(({ night, items }) => ({ night, title: nightTitle(night, now), events: items }));
  });

  /** All of them, in the page's order. */
  protected readonly nights = computed(() => [...this.newYearsEve(), ...this.otherNights().flatMap((group) => group.events)]);
  protected readonly panelNight = computed(() => this.rows.picked(this.nights()));

  /** The 31st is behind us: the page says so and points to tonight's nights instead. */
  protected readonly over = nightOf(Date.now()) > this.season.newYearsEve;

  /** In the browser, once the page is up: the coaching pill reads localStorage, which the server
   * can't, so it shows from here on rather than disagree with the server's markup. */
  protected readonly inBrowser = signal(false);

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
    const ready = computed(() => this.inBrowser() && this.nights().length > 0);
    effect(() => {
      if (ready()) untracked(() => this.coach.peekOnVisit());
    });

    this.rows.pickUp(this.nights);
    this.rows.watchWidth(this.main);
  }

  /** The first row of the page is the one the sbirciata slides. */
  protected peekOf(event: EventCardDto): number {
    return event.id === this.nights()[0]?.id ? this.coach.peek() : 0;
  }
}
