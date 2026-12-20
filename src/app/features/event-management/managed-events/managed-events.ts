import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, catchError, filter, forkJoin, map, of, switchMap, take } from 'rxjs';
import { CityDto } from '../../../core/models/city.model';
import { EventCardDto, EventManagementTab } from '../../../core/models/event.model';
import { OrganizerAdminDto } from '../../../core/models/organizer.model';
import { CitiesService } from '../../../core/services/cities.service';
import { EventManagementService, ManagedEventsFilters } from '../../../core/services/event-management.service';
import { OrganizersService } from '../../../core/services/organizers.service';
import { SidebarPushDirective } from '../../../shared/directives/sidebar-push.directive';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { EVENT_MANAGEMENT_CONTEXT } from '../event-management.context';
import { EventSearch } from './event-search/event-search';
import { ManagedEventCard } from './managed-event-card/managed-event-card';
import { MANAGEMENT_TABS, ManagementTabs } from './management-tabs/management-tabs';
import { OrganizerFilter } from './organizer-filter/organizer-filter';
import { ProposedVenues } from './proposed-venues/proposed-venues';
import { PROPOSED_VENUES_VIEW } from '../../../core/config/venue-proposal';

const PAGE_SIZE = 20;

/** What an empty tab says. TO_REVIEW: as the reviewers see it (whoever proposed them: EMPTY_WAITING). */
const EMPTY_TAB: Record<EventManagementTab, string> = {
  TO_REVIEW: 'Niente da rivedere: qui arrivano le serate segnalate da chi balla, da pubblicare o eliminare.',
  UPCOMING: 'Nessuna serata in programma.',
  CANCELLED: 'Nessuna serata annullata. Se una salta, annullala dalla sua pagina: chi aveva detto «ci vado» lo vede subito.',
  PAST: 'Nessuna serata passata.',
};
const EMPTY_WAITING = 'Nessuna serata in attesa. Quelle che segnali restano qui finché non le controlliamo.';

/**
 * The nights' list, as on the canvas: "Serate" for the admin (AdminSerate: every night, a search,
 * the organizer filter and "Nuova serata" at the bottom) and "Serate pubblicate" for the organizer
 * (SeratePubblicate: their own, "Pubblica una serata" on top), and «Le tue segnalazioni» for whoever
 * proposes them, with the venues they proposed beside. Its tabs with their counts, and "Carica altre"
 * for the next page. Each card opens the night's page.
 */
@Component({
  selector: 'app-managed-events',
  imports: [
    RouterLink,
    SidebarPushDirective,
    EventSearch,
    OrganizerFilter,
    ManagedEventCard,
    ManagementTabs,
    ProposedVenues,
  ],
  host: { class: 'block min-h-dvh bg-ground text-(--ev-text)' },
  templateUrl: './managed-events.html',
})
export class ManagedEvents {
  protected readonly context = inject(EVENT_MANAGEMENT_CONTEXT);
  private readonly service = inject(EventManagementService);
  private readonly organizers = inject(OrganizersService);

  protected readonly isAdmin = this.context.scope === 'admin';
  /** «Le tue segnalazioni»: the nights the user proposed, not a page of theirs. */
  protected readonly proposing = this.context.scope === 'submitter';
  /** Its nights or the venues it proposed (?vista=locali): in the link, so «Segnala un locale» lands on them. */
  protected readonly showingVenues = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((query) => this.proposing && query.get('vista') === PROPOSED_VENUES_VIEW.vista)),
    { initialValue: false },
  );
  protected readonly views = computed(() => [
    { label: 'Serate', query: {}, current: !this.showingVenues() },
    { label: 'Locali', query: PROPOSED_VENUES_VIEW, current: this.showingVenues() },
  ]);
  /** The organizer's page, named over the heading. */
  protected readonly organizer = this.organizers.myOrganizer;
  private readonly contributeEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.communitySubmissions);
  /** This list's tabs (MANAGEMENT_TABS), the first one open. «Da rivedere» only with communitySubmissions:
   * the backend doesn't know TO_REVIEW without it. */
  protected readonly tabs = MANAGEMENT_TABS[this.context.scope].filter(
    ({ tab }) => tab !== 'TO_REVIEW' || this.contributeEnabled,
  );
  protected readonly tab = signal<EventManagementTab>(this.tabs[0].tab);
  protected readonly events = signal<EventCardDto[]>([]);
  protected readonly counts = signal<Partial<Record<EventManagementTab, number>>>({});
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly hasMore = signal(false);
  protected readonly emptyText = computed(() =>
    this.proposing && this.tab() === 'TO_REVIEW' ? EMPTY_WAITING : EMPTY_TAB[this.tab()],
  );
  /** When the list was loaded: tells the nights that are over. */
  protected readonly now = Date.now();

  private readonly search = signal<string | null>(null);
  private readonly filterOrganizer = signal<OrganizerAdminDto | null>(null);
  private readonly cities = toSignal(inject(CitiesService).getCities().pipe(catchError(() => of<CityDto[]>([]))), {
    initialValue: [] as CityDto[],
  });
  /** "Milano · tutte" next to the admin's heading: the city, and whose nights. */
  protected readonly scopeLabel = computed(() => {
    const cities = this.cities();
    const city = cities.length === 1 ? `${cities[0].name} · ` : '';
    return `${city}${this.filterOrganizer()?.name ?? 'tutte'}`;
  });

  private readonly page = signal(0);
  /** switchMap: only the latest asked for shows, however fast the tabs and the filters change. */
  private readonly reload$ = new Subject<void>();
  private readonly recount$ = new Subject<void>();

  constructor() {
    this.reload$
      .pipe(
        switchMap(() =>
          this.service
            .list(this.context.scope, this.tab(), this.page(), PAGE_SIZE, this.filters())
            .pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.loading.set(false);
        this.loadFailed.set(result === null);
        if (!result && this.page() > 0) {
          // «Carica altre» failed: what's shown stays, and the next tap asks for the same page.
          this.page.update((page) => page - 1);
          return;
        }
        this.setCounts({ [this.tab()]: result?.page.totalElements });
        if (!result) return;
        this.events.update((shown) => (result.page.number === 0 ? result.content : [...shown, ...result.content]));
        this.hasMore.set(result.page.number + 1 < result.page.totalPages);
      });

    // One night per tab is enough to know how many it holds. Not the open one: its list says it.
    this.recount$
      .pipe(
        switchMap(() =>
          forkJoin(
            Object.fromEntries(
              this.tabs
                .filter(({ tab }) => tab !== this.tab())
                .map(({ tab }) => [
                  tab,
                  this.service.list(this.context.scope, tab, 0, 1, this.filters()).pipe(
                    map((result) => result.page.totalElements),
                    catchError(() => of(undefined)),
                  ),
                ]),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((totals) => this.setCounts(totals));

    if (this.context.scope === 'organizer') this.organizers.ensureMine().pipe(catchError(() => of(null))).subscribe();
    // The nights load the first time they show: «Locali» opened first asks only for its venues.
    toObservable(this.showingVenues)
      .pipe(
        filter((venues) => !venues),
        take(1),
      )
      .subscribe(() => this.refilter());
  }

  protected selectTab(tab: EventManagementTab): void {
    if (tab === this.tab()) return;
    // Left before its list was in, which is dropped (switchMap): its count is asked for with the others.
    const unfinished = this.loading();
    this.tab.set(tab);
    this.load();
    if (unfinished) this.recount$.next();
  }

  protected onSearch(search: string): void {
    this.search.set(search || null);
    this.refilter();
  }

  protected onOrganizer(organizer: OrganizerAdminDto | null): void {
    this.filterOrganizer.set(organizer);
    this.refilter();
  }

  protected loadMore(): void {
    this.page.update((page) => page + 1);
    this.loadFailed.set(false);
    this.loading.set(true);
    this.reload$.next();
  }

  private setCounts(counts: Partial<Record<EventManagementTab, number>>): void {
    this.counts.update((known) => ({ ...known, ...counts }));
  }

  private filters(): ManagedEventsFilters {
    return { search: this.search(), organizerId: this.filterOrganizer()?.id ?? null };
  }

  private refilter(): void {
    this.load();
    this.recount$.next();
  }

  /** From the first page, emptied meanwhile so another tab's nights don't linger. */
  private load(): void {
    this.page.set(0);
    this.events.set([]);
    this.hasMore.set(false);
    this.loadFailed.set(false);
    this.loading.set(true);
    this.reload$.next();
  }
}
