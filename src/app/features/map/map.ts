import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, firstValueFrom, interval } from 'rxjs';
import type { LatLng, LatLngBounds, Layer, Map as LeafletMap, MaplibreGL, Marker } from 'leaflet';
import { AuthModal } from '../../shared/auth-modal/auth-modal';
import { EventsService, MapBounds } from '../../core/services/events.service';
import { VenuesService } from '../../core/services/venues.service';
import { CitiesService } from '../../core/services/cities.service';
import { DanceStylesService } from '../../core/services/dance-styles.service';
import { EngagementChange, EventEngagementService } from '../../core/services/event-engagement.service';
import { EventFiltersService } from '../../core/services/event-filters.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { MapViewStateService } from '../../core/services/map-view-state.service';
import { PRECISE_FIX_METERS, UserLocationService, UserPosition } from '../../core/services/user-location.service';
import { Theme, ThemeService } from '../../core/services/theme.service';
import { KeepAliveHooks } from '../../core/routing/keep-alive-reuse.strategy';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { EventCardDto } from '../../core/models/event.model';
import { VenueMapPinDto } from '../../core/models/venue.model';
import { CityDto } from '../../core/models/city.model';
import { DanceStyleDto } from '../../core/models/dance-style.model';
import { isSpecialEventType } from '../../core/config/event-types';
import { isLiveAt } from '../../core/utils/event-format';
import { injectOwnFace, withCountChange } from '../../core/utils/going-faces';
import { specialPinLabel } from '../../core/utils/special-night';
import { compareByLiveThenStart, matchesEventFilters, nightOf, rangeLastNight } from '../../core/utils/event-filters';
import {
  boundsCenter,
  boundsContain,
  boundsEqual,
  boundsUnion,
  cityBounds,
  cityReach,
  cityViewBounds,
  distanceKm,
  GeoPoint,
  nearestCity,
  pointInBounds,
} from '../../core/utils/geo';
import { CurrentCityService } from '../../core/services/current-city.service';
import { preconnect } from '../../core/utils/preconnect';
import { loadStylesheet } from '../../core/utils/stylesheet';
import { supportsWebGL } from '../../core/utils/webgl';
import { environment } from '../../../environments/environment';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { EventFiltersDialog } from '../../shared/event-filters/event-filters-dialog';
import { VenuePinIcon } from '../../shared/event-filters/pin-icons';
import {
  CROWNED_ORGANIZER_INSTAGRAMS,
  MILAN_CENTER,
  MILAN_DEFAULT_ZOOM,
  VENUE_TYPES,
  VENUE_TYPE_LABELS,
} from '../../core/config/map-pins';
import { MAP_STYLE_URLS, MAP_TILEJSON_URL, MAP_TILES_ORIGIN } from '../../core/config/map-styles';
import { LAYER_HINTS, LAYER_OPTIONS, MapLayer, layerShowsEvents } from './map-layer';
import { MapPinIcons } from './map-pin-icons';
import { MapPlaceholder } from './map-placeholder';
import { MapSheet } from './map-sheet/map-sheet';
import { MapToolbar } from './map-toolbar/map-toolbar';
import { TabBarState } from '../../shared/navbar/tab-bar-state';

/** Fallback view when there's no city yet to centre on: Milano, zoomed to city level. */
const DEFAULT_CENTER = MILAN_CENTER;
const DEFAULT_ZOOM = MILAN_DEFAULT_ZOOM;

/** How long the map waits for the open cities before it opens without them: a slow server or a phone's
 * network would otherwise leave the page without a map, looking hung. */
const CITY_WAIT_MS = 3000;

/** Ticks the `now` signal: the card's LIVE badge and countdowns, the pins'
 * live pulse and the day filter all depend on the clock, not just on the
 * data — an event can go live, or end, with no new fetch. */
const CLOCK_TICK_MS = 30 * 1000;

/** How far the view may stick out of the last searched area (a share of its
 * own size, per side) before "Cerca in questa zona" shows up — enough that
 * the pan centring a tapped pin doesn't trigger it. */
const SEARCH_TOLERANCE = 0.25;

/** The sheet grows to the full card once a pin is tapped, so the pin is
 * centred clear of at least this much at the bottom on phones: the sheet's
 * header plus an event card with its 3:4 flyer and buttons, about 290-320px. */
const SELECTED_CARD_MIN_PX = 320;

/** Stacking for pins close enough to overlap, on top of Leaflet's own
 * (further south = in front), which a pin's height of offset already beats:
 * venue badges under every event pin (when a place hosts an event right now,
 * the event is what the visitor should be able to tap), events in progress
 * over every other event (a concert days away included: what's on now is
 * what the visitor can still go to, and its LIVE tag must show), then a
 * special night (SPECIAL_EVENT_TYPES) over the plain ones, then a crowned one
 * (CROWNED_ORGANIZER_INSTAGRAMS) over its like so no neighbour hides the
 * crown — all three adding up, live outweighing the other two together — and
 * "Intorno a me"'s dot over every pin but the open one (taps go through it),
 * and the open pin or badge over everything. */
const VENUE_PIN_Z_OFFSET = -1000;
const CROWNED_PIN_Z_OFFSET = 250;
const SPECIAL_PIN_Z_OFFSET = 500;
const LIVE_PIN_Z_OFFSET = 1000;
const USER_LOCATION_Z_OFFSET = 1900;
const SELECTED_PIN_Z_OFFSET = 2000;

/** Zoomed in past the city view (DEFAULT_ZOOM, where a jump to a city or
 * "Intorno a me" lands), every live pin in view plays its full effect: one
 * pinch in is enough — few go further, they're browsing the city. At city
 * zoom they rest, or a whole city's night would be a light show (see the live
 * pins in styles.css). */
const CLOSE_ZOOM = 15;

/** A live pin's entrance (see playIntro()): the full effect for this long
 * after its drop, staggered outward from the pin nearest the middle of the
 * view, by distance. */
const INTRO_MS = 3000;
const INTRO_STAGGER_MS_PER_PX = 3;
const INTRO_STAGGER_MAX_MS = 1200;

/** "Intorno a me": a real GPS fix (a few to ~100 m on phones) gets its
 * accuracy circle and a zoom that fits it, capped at LOCATE_MAX_ZOOM. Past
 * PRECISE_FIX_METERS the fix is Wi-Fi/IP guesswork (desktops: often several
 * km, bigger than the whole city): no circle, just the dot at city zoom and a
 * note saying it's rough. The cap is 14, not street level: a couple of km
 * around the visitor is what "events near me" needs, and it's the last zoom
 * served by the light z13 vector tiles (~125 KB each) — from 15 up MapLibre
 * switches to z14 tiles, ~3x heavier, mostly POIs this style never draws.
 * Closer is one pinch away. */
const LOCATE_MAX_ZOOM = 14;
const LOCATE_APPROX_ZOOM = 13;
const LOCATE_MESSAGE_MS = 5000;
/** The classic "you are here" blue, outside the pin palette on purpose. */
const USER_LOCATION_COLOR = '#3b82f6';

/** The app only covers Lombardia for now: panning is kept to it (plus a
 * margin, so its borders never sit flush with the screen edge) and zooming out
 * stops once the whole region fits a phone. Without this, dragging or
 * zooming far away downloaded basemap tiles for places with no events at all.
 * The whole of Italy is [35.0, 5.5]–[47.8, 19.5] at zoom 5. */
const MAP_BOUNDS: [[number, number], [number, number]] = [
  [44.4, 8.2],
  [46.9, 11.7],
];
const MAP_MIN_ZOOM = 7;

/** The shortest credit OpenStreetMap's attribution guidelines accept, linked
 * to their copyright page — required under the ODbL for every basemap here.
 * Shown but not tappable on /mappa (see the attribution rule in styles.css). */
const OSM_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

/** Room the floating UI takes over the map, in px from each edge — see
 * observeInsets(). */
interface MapInsets {
  top: number;
  bottom: number;
  left: number;
}

const NO_INSETS: MapInsets = { top: 0, bottom: 0, left: 0 };

function toMapBounds(bounds: LatLngBounds): MapBounds {
  return {
    minLat: bounds.getSouth(),
    maxLat: bounds.getNorth(),
    minLng: bounds.getWest(),
    maxLng: bounds.getEast(),
  };
}

/** The other way round, as Leaflet takes a box: south-west, north-east. */
function toCorners(bounds: MapBounds): [[number, number], [number, number]] {
  return [
    [bounds.minLat, bounds.minLng],
    [bounds.maxLat, bounds.maxLng],
  ];
}

/** A pan of `offset` pixels along one axis, kept to the bounds running from `min` to `max` on it (container
 * pixels): the view, `size` long, ends up inside them, or centred on them where it's the longer. Whole
 * pixels rounded inwards, as panBy rounds: half a pixel out and Leaflet would nudge the map back after. */
function withinBounds(offset: number, min: number, max: number, size: number): number {
  if (max - min <= size) return Math.round((min + max - size) / 2);
  return Math.min(Math.max(Math.round(offset), Math.ceil(min)), Math.floor(max - size));
}

/** A venue's nights on the map: every event at the very same spot, soonest
 * first (compareByLiveThenStart, as in the sheet: one underway first). */
interface PinSpot {
  key: string;
  nights: EventCardDto[];
}

/** The events by the spot they're pinned on. A venue's nights all share it,
 * and stacked as pins of their own they showed through each other's smoked
 * bodies, their halos adding up, with only the top one to tap: the map draws
 * one pin per spot (see drawMarkers()), and its card lists the others. */
function pinSpots(events: readonly EventCardDto[], now: number): PinSpot[] {
  const bySpot = new Map<string, EventCardDto[]>();
  for (const event of events) {
    const key = spotKey(event);
    const nights = bySpot.get(key);
    if (nights) nights.push(event);
    else bySpot.set(key, [event]);
  }
  return [...bySpot].map(([key, nights]) => ({
    key,
    nights: nights.length > 1 ? nights.sort((x, y) => compareByLiveThenStart(x, y, now)) : nights,
  }));
}

function spotKey(event: { latitude: number; longitude: number }): string {
  return `${event.latitude},${event.longitude}`;
}

/**
 * /mappa. Events are fetched for an area only when the visitor asks — the
 * first view, "Cerca in questa zona", "Intorno a me", jumping to a city —
 * never on a plain pan or zoom, which used to fire a request on every stop
 * and is what the backend (a small VPS) can't afford. Everything else (day,
 * styles, type, price) filters what's already here, client-side, through
 * EventFiltersService — shared with /lista. Venues ("Locali e scuole") are
 * fetched per city, only once their layer is switched on.
 */
@Component({
  selector: 'app-map',
  imports: [SidebarPushDirective, AuthModal, MapToolbar, MapSheet, EventFiltersDialog, VenuePinIcon],
  templateUrl: './map.html',
  styleUrl: './map.css',
  host: {
    '[style.--map-inset-top]': "insets().top + 'px'",
    '[style.--map-inset-bottom]': "insets().bottom + 'px'",
    '[style.--map-inset-left]': "insets().left + 'px'",
    // The bottom bar steps aside while a card is open: the map takes its place.
    '[style.--bottom-inset]': "cardOpen() ? 'env(safe-area-inset-bottom)' : null",
  },
})
export class MapPage implements AfterViewInit, OnDestroy, KeepAliveHooks {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);
  private readonly destroyRef = inject(DestroyRef);

  private readonly eventsService = inject(EventsService);
  private readonly venuesService = inject(VenuesService);
  private readonly citiesService = inject(CitiesService);
  private readonly danceStylesService = inject(DanceStylesService);
  private readonly mapViewState = inject(MapViewStateService);
  private readonly themeService = inject(ThemeService);
  private readonly userLocation = inject(UserLocationService);
  protected readonly filters = inject(EventFiltersService);
  /** Parteciperò/Mi piace state for the open card — see EventEngagementService. */
  protected readonly engagement = inject(EventEngagementService);
  private readonly ownFace = injectOwnFace();

  protected readonly listEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.eventListPage);
  /** While only places show (Scuole, Locali e scuole), Lista goes to
   * /scuole — while that page is on. */
  protected readonly schoolListEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.schoolListPage);
  /** Off, the venue card has no "Vedi dettagli": /luogo/:id wouldn't match
   * and the link would land on the home page instead. */
  protected readonly venuePageEnabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.venueDetailsPage);
  /** On, the map opens on the app's city (CurrentCityService) by zone and follows it when it changes, the
   * toolbar has its CityChip in place of Filtri's "Vai in città", and it pans as far as the open cities
   * reach (citta-plan.md). */
  protected readonly cityPickerOn = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.cityPicker);
  private readonly currentCity = inject(CurrentCityService);
  /** The app's city the map last went to: it moves again only when that city changes. */
  private shownCityId: number | null = null;
  /** The app's city changed while the page sat detached: it goes there once back (onRouteAttached). */
  private pendingCity: CityDto | null = null;
  /** How far the map pans: MAP_BOUNDS, or with the flag the reach of the city it's on (lockTo). */
  private maxBounds: [[number, number], [number, number]] = MAP_BOUNDS;
  /** With the flag, the open city the map is kept to (lockTo). */
  private lockedCity: CityDto | null = null;

  private readonly mapArea = viewChild<ElementRef<HTMLDivElement>>('mapArea');
  private readonly mapContainer = viewChild<ElementRef<HTMLDivElement>>('mapContainer');
  private readonly panel = viewChild<ElementRef<HTMLDivElement>>('panel');
  private readonly toolbar = viewChild(MapToolbar, { read: ElementRef });
  private readonly sheet = viewChild(MapSheet, { read: ElementRef });
  /** The same sheet as a component, for its unfold(). */
  private readonly sheetComponent = viewChild(MapSheet);

  protected readonly cities = signal<CityDto[]>([]);
  protected readonly danceStyles = signal<DanceStyleDto[]>([]);

  protected readonly events = signal<EventCardDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal(false);
  protected readonly selectedEvent = signal<EventCardDto | null>(null);
  /** The tapped venue badge, whose card shows in the sheet. Never set
  together with selectedEvent: opening one closes the other. Kept as is
  while away on the venue's page (keepAlive), so its card is still open on
  the way back. */
  protected readonly selectedVenue = signal<VenueMapPinDto | null>(null);
  /** A night or a place open in the sheet: the phones' bottom bar hides meanwhile (TabBarState). */
  protected readonly cardOpen = computed(() => this.selectedEvent() !== null || this.selectedVenue() !== null);
  private readonly tabBar = inject(TabBarState);

  /** True when the backend hit its limit and some events may be missing. */
  protected readonly truncated = signal(false);

  /** The area `events` covers: the bounds of the last search that came back. */
  private readonly searchedBounds = signal<MapBounds | null>(null);
  protected readonly hasSearched = computed(() => this.searchedBounds() !== null);
  /** searchedBounds plus wherever the map panned on its own to show a tapped
   * pin (centerOn): the visitor didn't go anywhere, so no "Cerca in questa
   * zona" for it. What areaStale() measures the view against. */
  private readonly settledBounds = signal<MapBounds | null>(null);
  /** What's on screen, updated on every moveend — costs no request. */
  private readonly viewBounds = signal<MapBounds | null>(null);

  /** What the map shows, picked under "Sulla mappa" in the filters (LAYER_OPTIONS): events (the
   * default), everything, or places without events; schools only when /scuole sent the visitor here. */
  protected readonly mapLayer = signal<MapLayer>('events');
  protected readonly showEvents = computed(() => layerShowsEvents(this.mapLayer()));
  protected readonly showVenues = computed(() => this.mapLayer() !== 'events');
  protected readonly layerOptions = LAYER_OPTIONS;
  /** The schools alone are a part of "Locali e scuole": that choice stays pressed, the chip says "Solo scuole". */
  protected readonly pickedLayer = computed(() => (this.mapLayer() === 'schools' ? 'venues' : this.mapLayer()));
  protected readonly layerHint = computed(() => LAYER_HINTS[this.mapLayer()]);
  protected readonly venueLegend = VENUE_TYPES.map((type) => ({ type, label: VENUE_TYPE_LABELS[type] }));

  protected readonly venuesError = signal(false);
  /** Venues are fixed places, so each city is fetched once per page lifetime
   * and kept here — panning or switching layers again never refetches. Only
   * this visitor writing a night or a venue lets them go (dropStale). */
  private readonly venuesByCity = signal<ReadonlyMap<number, VenueMapPinDto[]>>(new Map());
  /** Cities whose venues are in flight, so a quick switch doesn't double-fetch. */
  private readonly venueRequests = signal<ReadonlySet<number>>(new Set());
  protected readonly venuesLoading = computed(() => this.venueRequests().size > 0);

  /** The city the map is looking at (the nearest active one, if any is
   * close): the venues API is per city, and it's the highlighted chip under
   * "Città" in the filters. */
  protected readonly viewCity = computed(() => {
    const view = this.viewBounds();
    return view ? nearestCity(this.cities(), boundsCenter(view)) : null;
  });

  /** Every city fetched so far — they're far apart, so all can stay drawn. */
  private readonly visibleVenues = computed(() => {
    if (!this.showVenues()) return [];
    const venues = Array.from(this.venuesByCity().values()).flat();
    return this.mapLayer() === 'schools' ? venues.filter((venue) => venue.type === 'SCHOOL') : venues;
  });

  protected readonly venuesInView = computed(() => {
    const view = this.viewBounds();
    if (!view) return 0;
    return this.visibleVenues().filter((venue) => pointInBounds(view, venue.latitude, venue.longitude)).length;
  });

  /** "Intorno a me" in progress — the button shows a spinner meanwhile. */
  protected readonly locating = this.userLocation.locating;
  /** Why the last "Intorno a me" failed, or that its fix is only approximate —
   * shown briefly over the map. */
  protected readonly locateMessage = signal<string | null>(null);

  /** The app is zoneless, so nothing else would re-render the card, or drop
   * a night that just ended, while time moves on. */
  protected readonly now = signal(Date.now());

  /** Opens the shared login dialog when a signed-out visitor taps
   * Parteciperò/Mi piace — both require a session server-side. */
  protected readonly authOpen = signal(false);
  protected readonly filtersOpen = signal(false);

  /** Tracks the md: breakpoint (768px), where the toolbar and the sheet turn
   * into a panel on the left — see observeInsets(). */
  private readonly isDesktop = signal(false);

  protected readonly insets = signal<MapInsets>(NO_INSETS, {
    equal: (a, b) => a.top === b.top && a.bottom === b.bottom && a.left === b.left,
  });

  protected readonly filteredEvents = computed(() => {
    if (!this.showEvents()) return [];
    const filters = this.filters.state();
    const now = this.now();
    return this.events().filter((event) => matchesEventFilters(event, filters, now));
  });

  /** Pins on the map: the filtered events, plus the open card's own event even
   * when a filter would hide it — opened from an event's page ("Vedi sulla
   * mappa") with another day picked, say. */
  private readonly pinnedEvents = computed(() => {
    const events = this.filteredEvents();
    const selected = this.selectedEvent();
    if (!selected || !this.showEvents() || events.some((event) => event.id === selected.id)) return events;
    return [...events, selected];
  });

  /** The nights at the open card's spot, the open one among them, soonest
   * first: its card's "Altre serate qui". Empty for a venue's only night. */
  protected readonly selectedSpotNights = computed(() => {
    const selected = this.selectedEvent();
    if (!selected) return [];
    const key = spotKey(selected);
    const nights = this.pinnedEvents().filter((event) => spotKey(event) === key);
    if (nights.length < 2) return [];
    const now = this.now();
    return nights.sort((x, y) => compareByLiveThenStart(x, y, now));
  });

  /** The filtered events inside the view, live first — the sheet's cards. */
  protected readonly eventsInView = computed(() => {
    const view = this.viewBounds();
    if (!view) return [];
    const now = this.now();
    return this.filteredEvents()
      .filter((event) => pointInBounds(view, event.latitude, event.longitude))
      .sort((a, b) => compareByLiveThenStart(a, b, now));
  });

  /** The backend caps a search (MAP_LIMIT) and returns the earliest events
   * first, so a cap only matters if the picked days reach past the last
   * night it returned — "stasera" is complete even from a capped search. */
  private readonly truncatedForRange = computed(() => {
    if (!this.truncated() || !this.showEvents()) return false;
    const lastNight = rangeLastNight(this.filters.range(), this.now());
    if (lastNight === null) return true;
    const latestStart = Math.max(...this.events().map((event) => Date.parse(event.startAt)));
    return lastNight >= nightOf(latestStart);
  });
  protected readonly showTruncatedNotice = computed(() => this.truncatedForRange() && !this.loading());

  /** "Cerca in questa zona" is worth offering: the view left the area the
   * last search covered (or zoomed in on a capped one), or — with places on —
   * it's over a city whose venues aren't here yet. Never before the first
   * search, which runs by itself. */
  protected readonly areaStale = computed(() => {
    const searched = this.searchedBounds();
    const settled = this.settledBounds();
    const view = this.viewBounds();
    if (!searched || !settled || !view) return false;

    if (this.showEvents()) {
      if (!boundsContain(settled, view, SEARCH_TOLERANCE)) return true;
      // Zoomed in on a capped result: the closer view may hold what the cap left out.
      if (this.truncatedForRange() && !boundsEqual(searched, view)) return true;
    }
    const city = this.viewCity();
    return this.showVenues() && city !== null && !this.venuesByCity().has(city.id) && !this.venueRequests().has(city.id);
  });

  protected readonly showSearchButton = computed(() => this.areaStale() || (this.loading() && this.hasSearched()));

  protected readonly selectedGoing = computed(() => {
    const event = this.selectedEvent();
    return event ? this.engagement.isGoing(event.id) : false;
  });
  protected readonly selectedLiked = computed(() => {
    const event = this.selectedEvent();
    return event ? this.engagement.isLiked(event.id) : false;
  });

  /** For whichever card is open, event or venue. */
  protected readonly selectedDistanceKm = computed(() => {
    const place = this.selectedEvent() ?? this.selectedVenue();
    const position = this.userLocation.position();
    if (!place || !position) return null;
    return distanceKm(position, { lat: place.latitude, lng: place.longitude });
  });

  /** "Mostra N serate" in the filters dialog. */
  protected readonly dialogResultCount = computed(() =>
    this.showEvents() && this.hasSearched() ? this.eventsInView().length : null,
  );

  private map: LeafletMap | null = null;
  /** One marker per spot (pinSpots()), by its key — see drawMarkers(). `event`
  is the night it shows, refreshed on every sync, so a click never opens the
  card with a stale copy (e.g. the counts from before a like); `live`, so the
  sync can tell a pin that just went live. */
  private markers = new Map<string, { marker: Marker; event: EventCardDto; live: boolean }>();
  /** One marker per visible venue, by id — see drawVenueMarkers(). */
  private venueMarkers = new Map<string, Marker>();
  /** The venue whose card to open once its badge is drawn — see takePageRequests. */
  private pendingVenueId: string | null = null;
  /** The "you are here" dot plus its accuracy circle, replaced on each locate. */
  private userLocationLayer: Layer | null = null;
  private locateMessageTimer: ReturnType<typeof setTimeout> | null = null;
  private leaflet: typeof import('leaflet') | null = null;
  private pinIcons: MapPinIcons | null = null;
  /** The basemap — see showBaseLayer(): normally the MapLibre layer, restyled
   * to basemapStyleUrl on each theme switch; the Voyager raster instead when
   * MapLibre can't run. */
  private glLayer: MaplibreGL | null = null;
  private rasterLayer: Layer | null = null;
  private basemapStyleUrl = MAP_STYLE_URLS.light;
  private basemapLoading = false;
  /** MapLibre's Leaflet layer module, imported once — see loadGlModule(). */
  private glModule: Promise<typeof import('@maplibre/maplibre-gl-leaflet')> | null = null;
  /** Under the pins until the basemap has drawn — see MapPlaceholder. */
  private placeholder: MapPlaceholder | null = null;
  /** The in-flight getMapEvents call, cancelled when a newer one starts so a
   * slow response for an old area can't overwrite the current pins. */
  private eventsRequest: Subscription | null = null;
  /** False while the page sits detached on another route — see
   * onRouteDetached(). */
  private onScreen = true;

  constructor() {
    this.engagement.changes.pipe(takeUntilDestroyed()).subscribe((change) => this.adjustCount(change));
    // The open card has the screen's bottom to itself.
    effect(() => this.tabBar.hidden.set(this.cardOpen()));
    // What the floating UI covers, watched on its elements as they are now: once at ngAfterViewInit it
    // sometimes never took on a page loaded straight on /mappa (insets left at 0, "Intorno a me" and the
    // attribution under the sheet), the elements it watched made anew by then. Again if they change.
    effect((onCleanup) => {
      const elements = [this.mapArea(), this.panel(), this.toolbar(), this.sheet()].map(
        (ref) => ref?.nativeElement as HTMLElement | undefined,
      );
      if (!this.isBrowser || elements.some((element) => !element)) return;
      onCleanup(this.observeInsets(elements as HTMLElement[]));
    });

    // The app's city changed ("Dove balli?", from this page's chip or another's): the map goes there.
    if (this.cityPickerOn) {
      effect(() => {
        const city = this.currentCity.city();
        if (city) untracked(() => this.followCity(city));
      });
    }

    // Client-only: the HTTP transfer cache isn't picking these up, so
    // fetching them during SSR too just means fetching them twice (see
    // events/Leaflet below, which already avoid this the same way). Both are
    // cached for the visit, shared with /lista.
    if (this.isBrowser) {
      this.citiesService.getCities().subscribe({
        next: (cities) => this.cities.set(cities),
        error: () => this.cities.set([]),
      });
      this.danceStylesService.getDanceStyles().subscribe({
        next: (styles) => this.danceStyles.set(styles),
        error: () => this.danceStyles.set([]),
      });

      const desktopQuery = window.matchMedia('(min-width: 768px)');
      this.isDesktop.set(desktopQuery.matches);
      const handleDesktopChange = (event: MediaQueryListEvent) => this.isDesktop.set(event.matches);
      desktopQuery.addEventListener('change', handleDesktopChange);
      this.destroyRef.onDestroy(() => desktopQuery.removeEventListener('change', handleDesktopChange));

      interval(CLOCK_TICK_MS)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          if (this.onScreen) this.now.set(Date.now());
        });
    }

    // Sync the markers whenever the filters, the fetched events, the clock
    // (a pin turning live, a night ending) or the selected pin (which needs
    // its own highlighted icon) change. Cheap: unchanged pins are left alone.
    effect(() => {
      this.pinnedEvents();
      this.selectedEvent();
      this.drawMarkers();
    });

    effect(() => {
      this.visibleVenues();
      this.selectedVenue();
      this.drawVenueMarkers();
    });

    // Swap the basemap when the visitor flips the theme in the sidebar. A
    // no-op until initMap() has built the map, which applies it itself.
    effect(() => {
      void this.showBaseLayer(this.themeService.theme());
    });
  }

  async ngAfterViewInit(): Promise<void> {
    if (!this.isBrowser) return;

    // Dynamic import: leaflet touches `window` at module load time, which
    // doesn't exist during SSR. Leaflet is CJS/UMD, not real ESM: esbuild's
    // production bundle can synthesize a namespace that only has the module
    // under `.default` instead of spreading it onto the namespace itself
    // (works either way in dev, breaks silently in the optimized prod build).
    // Its stylesheet isn't in the initial bundle either (angular.json): only
    // this page uses it. Fetched alongside, and the map waits for both.
    // MapLibre too, the page's biggest chunk, but the map doesn't wait for it
    // (showBaseLayer does): started now rather than once the map is built,
    // with the tile server's connection opened meanwhile.
    if (supportsWebGL()) {
      preconnect(MAP_TILES_ORIGIN);
      // A failure is handled where it's awaited, in showBaseLayer — which
      // never runs if the page is left first.
      this.loadGlModule().catch(() => undefined);
      // The style and its TileJSON don't depend on the view: fetched now into
      // the HTTP cache, alongside the chunks and the city, instead of one after
      // the other once the map is built — the TileJSON is only fresh for an
      // hour, so most visits would wait on it before the first tile. MapLibre
      // asks with the same credentials (none cross-origin), so it gets them
      // from there. A failure here changes nothing: MapLibre just asks again.
      for (const url of [MAP_STYLE_URLS[this.themeService.theme()], MAP_TILEJSON_URL]) {
        fetch(url).catch(() => undefined);
      }
    }
    // With the flag, the app's city too (one request, cached for the visit): the map opens on it. Failed,
    // the map opens as it always did; slow, it doesn't wait past CITY_WAIT_MS, and the city arriving later
    // moves it there (followCity).
    const city = this.cityPickerOn ? firstValueFrom(this.currentCity.resolve()).catch(() => null) : null;
    const [leafletModule] = await Promise.all([
      import('leaflet'),
      loadStylesheet('leaflet.css'),
      city && Promise.race([city, new Promise((done) => setTimeout(done, CITY_WAIT_MS))]),
    ]);
    // Page left while Leaflet loaded: ngOnDestroy has already run, so a map
    // built now would never be removed.
    if (this.destroyRef.destroyed) return;
    this.leaflet = 'map' in leafletModule ? leafletModule : (leafletModule as unknown as { default: typeof leafletModule }).default;
    this.pinIcons = new MapPinIcons(this.leaflet);
    this.initMap(this.leaflet);
  }

  ngOnDestroy(): void {
    this.tabBar.hidden.set(false);
    if (this.locateMessageTimer) clearTimeout(this.locateMessageTimer);
    this.map?.remove();
    // Nulled so a basemap still loading (see showBaseLayer) sees the page is gone.
    this.map = null;
  }

  /** Leaving /mappa doesn't destroy this page: KeepAliveReuseStrategy
   * detaches it, Leaflet and MapLibre (WebGL context, loaded style and tiles)
   * included, so coming back shows the map as it was instead of an empty one
   * while the basemap rebuilds. Until then, the clock and the moveend
   * handler stand down. */
  onRouteDetached(): void {
    this.onScreen = false;
    this.tabBar.hidden.set(false);
  }

  /** Back on screen: resync what may have changed meanwhile — the container's
   * size, and the view and open pin, which openOnMap on an event's page
   * rewrites in mapViewState. Plain returns ask the backend nothing: what's
   * on the map is still the last search. Only a view moved somewhere the
   * last search didn't cover is searched, or the pin sent here couldn't show
   * up, and any view after this visitor wrote a night or a venue (dropStale).
   * The theme needs nothing here: its effect runs as soon as the view is
   * checked again. */
  onRouteAttached(): void {
    this.tabBar.hidden.set(this.cardOpen());
    const map = this.map;
    let moved = false;
    if (map) {
      // Still flagged off screen, so any moveend these fire is ignored —
      // viewBounds is set by hand right after.
      map.invalidateSize();
      const { center, zoom } = this.mapViewState;
      if (center && zoom !== null && (!map.getCenter().equals(center) || map.getZoom() !== zoom)) {
        // Sent to a pin in another city (openOnMap): the map locks to that one first, or it stops at the edge.
        if (this.cityPickerOn) this.lockToCityAt(center);
        map.setView(center, zoom, { animate: false });
        moved = true;
      }
      this.viewBounds.set(toMapBounds(map.getBounds()));
      this.glLayer?.getMaplibreMap().triggerRepaint();
    }
    this.onScreen = true;
    if (!map) return; // left before Leaflet loaded: initMap() does all of this itself

    this.now.set(Date.now());
    const selectedId = this.mapViewState.selectedEventId;
    // Opened on the map from an event's page (openOnMap) while only places
    // were showing: bring events back, or that pin could never open.
    if (selectedId && !this.showEvents()) this.mapLayer.set('both');
    if (this.selectedEvent()?.id === selectedId) {
      if (selectedId) this.engagement.sync(selectedId);
    } else {
      this.selectedEvent.set(null);
      this.restoreSelectedEvent(this.events());
    }
    const stale = this.dropStale();
    this.takePageRequests();
    if (stale || (moved && this.areaStale())) this.searchArea();

    // The app's city changed meanwhile (followCity): the map goes there now, unless the page the visitor
    // came from sent it somewhere on purpose (an event's or a place's page).
    const pending = this.pendingCity;
    this.pendingCity = null;
    if (pending && !moved) this.showCity(pending);
    // Sent elsewhere instead: that city change is spent all the same, or picking the city shown before
    // would look like no change (followCity) and leave the map where the other page sent it.
    else if (pending) this.shownCityId = pending.id;
  }

  /** Whether a night or a venue was written since the last search (MapViewStateService.stale). The
   * venues go, as they're otherwise fetched once, and their badges with them: one still on the map would
   * stay where it was (drawVenueMarkers). */
  private dropStale(): boolean {
    const stale = this.mapViewState.stale;
    this.mapViewState.stale = false;
    if (stale) {
      this.venuesByCity.set(new Map());
      this.venueMarkers.forEach((marker) => marker.remove());
      this.venueMarkers = new Map();
    }
    return stale;
  }

  /** What the page the visitor came from asked of the map, each read once
   * (MapViewStateService): the schools list, the layer of what it shows —
   * Scuole or every place (either fetches the city's venues); a venue's page,
   * places showing — the Scuole layer for a school, unless all places already
   * are — and that venue's card open as soon as its badge is drawn
   * (openPendingVenue). */
  private takePageRequests(): void {
    const asked = this.mapViewState.venueLayer;
    if (asked) {
      this.mapViewState.venueLayer = null;
      this.selectLayer(asked);
    }
    const venue = this.mapViewState.openVenue;
    if (!venue) return;
    this.mapViewState.openVenue = null;
    const layer = this.mapLayer();
    const shown = layer === 'venues' || layer === 'both' || (layer === 'schools' && venue.type === 'SCHOOL');
    if (!shown) this.selectLayer(venue.type === 'SCHOOL' ? 'schools' : 'venues');
    this.pendingVenueId = venue.id;
    this.openPendingVenue();
  }

  private initMap(L: typeof import('leaflet')): void {
    const container = this.mapContainer()?.nativeElement;
    if (!container) return;

    // Scroll-wheel and pinch zoom stay on; the on-screen +/- control is
    // redundant with those and was competing for corner space with our own UI.
    // Falls back to DEFAULT_CENTER/DEFAULT_ZOOM the first time this page is
    // ever visited in the session — mapViewState only has something once a
    // previous MapPage instance has actually panned/zoomed.
    // maxZoom on the map itself: Leaflet otherwise takes it from the tile
    // layers, and the dark (vector) basemap declares none — so without this
    // the dark theme could zoom in forever, the light one stopping at 20.
    // minZoom/maxBounds: Lombardia only, see MAP_BOUNDS. Viscosity 1 makes the
    // edge solid instead of letting the map be dragged past it and spring back.
    // zoomSnap: half levels, so a pinch settles close to where it was let go
    // instead of jumping to the next whole one (the vector basemap draws any
    // zoom sharp). The wheel needs wheelPxPerZoomLevel doubled to follow: at
    // Leaflet's 60 a single notch still rounds up to a whole level. zoomDelta
    // stays 1 — a double tap or the +/- keys are one deliberate step.
    // bounceAtZoomLimits off: a pinch stops at the limit, instead of
    // shrinking the map past it and springing back.
    // With the flag cityPicker: no further than the city it's on (lockTo),
    // and the first view is the app's city by zone (fitCity), unless
    // mapViewState already has one.
    const map = L.map(container, {
      zoomControl: false,
      maxZoom: 20,
      minZoom: MAP_MIN_ZOOM,
      maxBounds: this.maxBounds,
      maxBoundsViscosity: 1,
      bounceAtZoomLimits: false,
      zoomSnap: 0.5,
      wheelPxPerZoomLevel: 120,
    });
    this.map = map;
    // Leaflet fires 'resize' on a window resize and on invalidateSize.
    if (this.cityPickerOn) map.on('resize', () => this.limitZoomOut());
    const city = this.cityPickerOn ? this.currentCity.city() : null;
    if (city && !this.mapViewState.center) {
      this.fitCity(city);
    } else {
      const center = this.mapViewState.center ?? DEFAULT_CENTER;
      if (this.cityPickerOn) this.lockToCityAt(center);
      map.setView(center, this.mapViewState.zoom ?? DEFAULT_ZOOM);
      this.shownCityId = city?.id ?? null;
    }

    // Minimal attribution: OpenStreetMap — the data behind every basemap
    // layer — credited once here, so each layer only adds its own short
    // "© CARTO" / "© OpenMapTiles" and nothing is repeated when two are on at
    // once. Leaflet's own prefix (with its flag) stays as it is.
    map.attributionControl.addAttribution(OSM_ATTRIBUTION);

    this.placeholder = new MapPlaceholder(L, map, this.themeService.theme());
    void this.showBaseLayer(this.themeService.theme());

    // Only bookkeeping on a pan or zoom — no request: the "Cerca in questa
    // zona" button (areaStale) is how a new area gets searched.
    map.on('moveend', () => {
      // Detached, the container is out of the DOM and a window resize makes
      // Leaflet measure it as 0×0 — neither that view nor its bounds are real.
      if (!this.onScreen) return;
      const center = map.getCenter();
      this.mapViewState.center = [center.lat, center.lng];
      this.mapViewState.zoom = map.getZoom();
      this.viewBounds.set(toMapBounds(map.getBounds()));
    });
    this.viewBounds.set(toMapBounds(map.getBounds()));

    // Zooming in turns on every live pin's full effect, in CSS alone: no
    // icon is rebuilt, so their animations carry on.
    const markZoomedIn = () => container.classList.toggle('map-pins--close', map.getZoom() >= CLOSE_ZOOM);
    map.on('zoomend', markZoomedIn);
    markZoomedIn();

    // The one search nobody asks for: the first view — on schools alone, or
    // on a venue's layer, when the page the visitor came from asked for it.
    this.dropStale();
    this.takePageRequests();
    this.searchArea();
    // The layer may have been switched on while Leaflet was still loading.
    this.drawMarkers();
    this.drawVenueMarkers();
  }

  /** Measures how much of the map the floating UI covers — the toolbar at the
   * top and the sheet at the bottom on phones, the left-hand panel from md
   * up — into `insets`. They become the --map-inset-* variables on the host,
   * which keep "Intorno a me", "Cerca in questa zona" and Leaflet's
   * attribution clear of them, and they keep a centred pin in the part of
   * the map that's actually visible (centerOn, fitBounds). Returns how to stop. */
  private observeInsets([area, panel, toolbar, sheet]: HTMLElement[]): () => void {
    const measure = () => {
      const box = area.getBoundingClientRect();
      if (this.isDesktop()) {
        const { right } = panel.getBoundingClientRect();
        this.insets.set({ top: 0, bottom: 0, left: Math.max(0, Math.round(right - box.left)) });
      } else {
        const top = toolbar.getBoundingClientRect().bottom - box.top;
        const bottom = box.bottom - sheet.getBoundingClientRect().top;
        this.insets.set({ top: Math.max(0, Math.round(top)), bottom: Math.max(0, Math.round(bottom)), left: 0 });
      }
    };
    const observer = new ResizeObserver(measure);
    for (const element of [area, panel, toolbar, sheet]) observer.observe(element);
    return () => observer.disconnect();
  }

  /** Puts the basemap for `theme` on the map: one MapLibre layer, created on
   * first use (MapLibre itself loads lazily) and then just restyled on a theme
   * switch — same tiles, only the colours change, so the switch is instant and
   * downloads nothing new. Without WebGL (see supportsWebGL), or if MapLibre
   * fails to load, CARTO Voyager's raster stands in for both themes rather than
   * leaving the map blank. Either way the placeholder goes once it has drawn. */
  private async showBaseLayer(theme: Theme): Promise<void> {
    const L = this.leaflet;
    if (!L || !this.map) return;
    this.basemapStyleUrl = MAP_STYLE_URLS[theme];
    this.placeholder?.setTheme(theme);

    if (this.glLayer) {
      this.glLayer.getMaplibreMap().setStyle(this.basemapStyleUrl);
      return;
    }
    // Already on the raster fallback (one look for both themes), or MapLibre
    // is still loading — it picks up basemapStyleUrl once it's in.
    if (this.rasterLayer || this.basemapLoading) return;

    this.basemapLoading = true;
    try {
      if (!supportsWebGL()) throw new Error('WebGL unavailable');
      const styleUrl = this.basemapStyleUrl;
      const layer = await this.createGlLayer(styleUrl);
      if (!this.map) return; // page left meanwhile
      this.glLayer = layer.addTo(this.map);
      this.glLayer.getMaplibreMap().once('load', () => this.placeholder?.remove());
      // The theme may have flipped while MapLibre loaded.
      if (this.basemapStyleUrl !== styleUrl) this.glLayer.getMaplibreMap().setStyle(this.basemapStyleUrl);
    } catch (err) {
      if (!this.map) return;
      console.warn('Vector basemap unavailable, falling back to raster tiles', err);
      this.rasterLayer = this.createRasterLayer(L)
        .once('load', () => this.placeholder?.remove())
        .addTo(this.map);
    } finally {
      this.basemapLoading = false;
    }
  }

  /** Fallback basemap for browsers without WebGL. CARTO Voyager: the look
   * light.json is modelled on. Needs an API key (carto.com/basemaps/apikey);
   * free up to 1M tile requests a month for commercial use (5M
   * non-commercial) under CARTO's terms of 23 September 2026 — plenty for the
   * few visitors who end up here. */
  private createRasterLayer(L: typeof import('leaflet')): Layer {
    return L.tileLayer(
      `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${environment.cartoApiKey}`,
      {
        attribution: '© <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
        maxZoom: 20,
        subdomains: 'abcd',
      },
    );
  }

  /** Vector basemap drawn by MapLibre inside Leaflet's tile pane (markers stay
   * above it), via @maplibre/maplibre-gl-leaflet. Its attribution
   * ("© OpenMapTiles") comes from the style's own source. Drawn at most at
   * 2x: on a 3x screen that's under half the pixels to fill (9 → 4 per CSS
   * pixel), with no visible difference on a vector map. */
  private async createGlLayer(style: string): Promise<MaplibreGL> {
    const { maplibreGL } = await this.loadGlModule();
    return maplibreGL({ style, pixelRatio: Math.min(window.devicePixelRatio, 2) });
  }

  /** The same import for ngAfterViewInit, which starts it early, and
   * createGlLayer, which needs it: whichever comes first fetches it. */
  private loadGlModule(): Promise<typeof import('@maplibre/maplibre-gl-leaflet')> {
    return (this.glModule ??= import('@maplibre/maplibre-gl-leaflet'));
  }

  /** "Cerca in questa zona": the events in the current view (when they're
   * showing) and, with places on, the venues of the city it's over. */
  protected searchArea(): void {
    const map = this.map;
    if (!map) return;
    if (this.showEvents()) this.fetchEvents(toMapBounds(map.getBounds()));
    if (this.showVenues()) this.loadVenuesInView();
  }

  /** Searches once the move just started has settled — after "Intorno a me"
   * or a jump to a city, which ask for that new area. */
  private searchAfterMove(): void {
    this.map?.once('moveend', () => this.searchArea());
  }

  private fetchEvents(bounds: MapBounds): void {
    this.loading.set(true);
    this.error.set(false);

    // No cityId: the box is the area. A city filter would hide whatever is
    // just across its border from a visitor who panned there.
    this.eventsRequest?.unsubscribe();
    this.eventsRequest = this.eventsService
      .getMapEvents(bounds)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ events, truncated }) => {
          this.events.set(events);
          this.truncated.set(truncated);
          this.searchedBounds.set(bounds);
          this.settledBounds.set(bounds);
          this.loading.set(false);
          this.restoreSelectedEvent(events);
        },
        error: () => {
          this.loading.set(false);
          this.error.set(true);
        },
      });
  }

  /** Reopens the card for the pin that was selected before navigating away
  (e.g. to /evento/:id) — see mapViewState. Deliberately NOT consumed/nulled
  out here: navigating back can momentarily spin up two MapPage instances
  in a row (router/view-transition quirk, still under investigation), and
  the second one needs the id to still be there since the first's restore
  gets wiped out when it's torn down. Only selectEvent()/closeEvent() ever
  change it after that (and openOnMap on an event's page, see
  onRouteAttached). Re-running this on every later search is cheap for a
  pin that's already open — it only swaps in the fresh copy (so the card's
  counts follow the server, e.g. after a like on the event's page) and skips
  re-fetching toggle state. */
  private restoreSelectedEvent(events: EventCardDto[]): void {
    const id = this.mapViewState.selectedEventId;
    if (!id) return;

    const match = events.find((event) => event.id === id);
    if (!match) return;

    const alreadyOpen = this.selectedEvent()?.id === id;
    this.selectedVenue.set(null);
    this.selectedEvent.set(match);
    if (!alreadyOpen) this.engagement.sync(match.id);
  }

  /** Syncs the markers with pinnedEvents(), one per spot (pinSpots()): the
  open night where it's one of the spot's, else its soonest, live first, with
  a +N for the others. Pins already on the map stay put and only get a new
  icon when their look changed (live, open, which night, how many more), and
  only spots that appeared or went away are added/removed. Rebuilding every
  marker instead restarted every live pin's pulse animation on each
  selection, search or like. Icons come from MapPinIcons' cache, so an
  unchanged state is the very same object. Live pins that just showed up
  (the first search, a new area, a filter letting them back) or whose night
  just went live make their entrance. */
  private drawMarkers(): void {
    const L = this.leaflet;
    const map = this.map;
    const icons = this.pinIcons;
    if (!L || !map || !icons) return;

    const selectedId = untracked(() => this.selectedEvent()?.id);
    const now = Date.now();
    const previous = this.markers;
    const entering: Marker[] = [];
    const appearing: Marker[] = [];
    const spots = pinSpots(untracked(() => this.pinnedEvents()), now);
    this.markers = new Map();
    for (const { key, nights } of spots) {
      const event = nights.find((night) => night.id === selectedId) ?? nights[0];
      // Pins go live only once the event is actually underway — before that
      // (even "starting soon") the pin just sits there plain.
      const live = isLiveAt(event, now);
      const selected = event.id === selectedId;
      const crowned = CROWNED_ORGANIZER_INSTAGRAMS.has(event.organizerInstagram?.toLowerCase() ?? '');
      const special = isSpecialEventType(event.eventType);
      // Its when is only shown on the open pin: worked out for that one alone.
      const label = special && selected ? specialPinLabel(event) : null;
      const icon = icons.event(event.eventType, live, selected, crowned, label, nights.length - 1);
      const zIndexOffset = selected
        ? SELECTED_PIN_Z_OFFSET
        : (live ? LIVE_PIN_Z_OFFSET : 0) + (special ? SPECIAL_PIN_Z_OFFSET : 0) + (crowned ? CROWNED_PIN_Z_OFFSET : 0);
      const existing = previous.get(key);
      if (existing) {
        previous.delete(key);
        if (existing.marker.options.icon !== icon) existing.marker.setIcon(icon);
        if (existing.marker.options.zIndexOffset !== zIndexOffset) existing.marker.setZIndexOffset(zIndexOffset);
        // The same night going live, not another night of the spot shown.
        if (live && !existing.live && existing.event.id === event.id) entering.push(existing.marker);
        existing.event = event;
        existing.live = live;
        this.markers.set(key, existing);
      } else {
        const marker = L.marker([event.latitude, event.longitude], { icon, zIndexOffset }).addTo(map);
        const entry = { marker, event, live };
        marker.on('click', () => this.selectEvent(entry.event, marker.getLatLng()));
        (live ? entering : appearing).push(marker);
        this.markers.set(key, entry);
      }
    }
    previous.forEach(({ marker }) => marker.remove());
    this.playIntro(entering, appearing);
  }

  /** Pins' entrance, the ones nearest the middle of the view first, the rest
  rippling outward: every new pin switches on like a neon sign (the ignite);
  a live one (entering) also drops in with a shockwave and plays its full
  effect for INTRO_MS, then rests. Classes on Leaflet's marker element, not
  icons of their own: going back to rest rebuilds nothing. Should the icon
  change meanwhile (the pin is tapped), Leaflet resets the classes itself. */
  private playIntro(entering: Marker[], appearing: Marker[]): void {
    const map = this.map;
    const markers = [...entering, ...appearing];
    if (!map || !this.onScreen || markers.length === 0) return;

    const middle = map.getSize().divideBy(2);
    const distances = markers.map((marker) => map.latLngToContainerPoint(marker.getLatLng()).distanceTo(middle));
    const nearest = Math.min(...distances);
    let lastDelay = 0;
    markers.forEach((marker, i) => {
      const delay = Math.round(Math.min((distances[i] - nearest) * INTRO_STAGGER_MS_PER_PX, INTRO_STAGGER_MAX_MS));
      lastDelay = Math.max(lastDelay, delay);
      const element = marker.getElement();
      element?.style.setProperty('--map-pin-delay', `${delay}ms`);
      element?.classList.add('map-pin--ignite');
      if (i < entering.length) element?.classList.add('map-pin--intro');
    });
    setTimeout(() => {
      for (const marker of markers) marker.getElement()?.classList.remove('map-pin--intro', 'map-pin--ignite');
    }, lastDelay + INTRO_MS);
  }

  private selectEvent(event: EventCardDto, position: LatLng): void {
    this.selectedVenue.set(null);
    this.selectedEvent.set(event);
    this.mapViewState.selectedEventId = event.id;
    this.centerOn(position);
    this.engagement.sync(event.id);
  }

  /** From a card in the sheet. */
  protected selectFromSheet(event: EventCardDto): void {
    const L = this.leaflet;
    if (!L) return;
    this.selectEvent(event, L.latLng(event.latitude, event.longitude));
  }

  /** Pans (doesn't zoom) the pin into the middle of the part of the map the
  toolbar, the sheet (or the desktop panel) leave visible — on phones
  assuming the sheet already grown to the full card it's about to show. As
  close as the map's bounds let it: near their edge the pin stays off-middle,
  rather than the map panning past the edge and springing back. */
  private centerOn(position: LatLng): void {
    const L = this.leaflet;
    const map = this.map;
    if (!L || !map) return;

    const size = map.getSize();
    const { top, left } = this.insets();
    const bottom = this.isDesktop() ? 0 : Math.max(this.insets().bottom, SELECTED_CARD_MIN_PX);
    const target = L.point(left + (size.x - left) / 2, top + Math.max(0, size.y - top - bottom) / 2);
    const offset = map.latLngToContainerPoint(position).subtract(target);
    // panBy doesn't keep to maxBounds: Leaflet pulls the map back in only once it has stopped.
    const bounds = L.latLngBounds(this.maxBounds);
    const nw = map.latLngToContainerPoint(bounds.getNorthWest());
    const se = map.latLngToContainerPoint(bounds.getSouthEast());
    map.once('moveend', () => {
      const view = toMapBounds(map.getBounds());
      this.settledBounds.update((settled) => settled && boundsUnion(settled, view));
    });
    map.panBy(L.point(withinBounds(offset.x, nw.x, se.x, size.x), withinBounds(offset.y, nw.y, se.y, size.y)), {
      animate: true,
    });
  }

  /** Fetches the venues of each city in `cityIds` that isn't cached or
  already in flight. A failed city stays uncached, so asking again (the
  layer, "Cerca in questa zona") retries it. */
  private loadVenues(cityIds: number[]): void {
    for (const cityId of cityIds) {
      if (this.venuesByCity().has(cityId) || this.venueRequests().has(cityId)) continue;

      this.venueRequests.update((pending) => new Set(pending).add(cityId));
      const done = () =>
        this.venueRequests.update((pending) => {
          const next = new Set(pending);
          next.delete(cityId);
          return next;
        });
      this.venuesService
        .getMapVenues(cityId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (venues) => {
            done();
            this.venuesError.set(false);
            this.venuesByCity.update((byCity) => new Map(byCity).set(cityId, venues));
            // The open card follows its venue, corrected meanwhile (dropStale).
            this.selectedVenue.update((open) => venues.find((venue) => venue.id === open?.id) ?? open);
          },
          error: () => {
            done();
            this.venuesError.set(true);
          },
        });
    }
  }

  private loadVenuesInView(): void {
    const city = this.viewCity();
    if (city) this.loadVenues([city.id]);
  }

  /** Syncs the venue badges with visibleVenues(), same idea as drawMarkers():
  badges already on the map stay put, only venues that appeared or went away
  (layer toggled, a new city fetched) are added/removed, and only the badge
  whose selection changed gets a new icon. */
  private drawVenueMarkers(): void {
    const L = this.leaflet;
    const map = this.map;
    const icons = this.pinIcons;
    if (!L || !map || !icons) return;

    const selectedId = untracked(() => this.selectedVenue()?.id);
    const previous = this.venueMarkers;
    this.venueMarkers = new Map();
    for (const venue of untracked(() => this.visibleVenues())) {
      const selected = venue.id === selectedId;
      const icon = icons.venue(venue.type, selected);
      // The open one comes up over the event pins, or one sitting on it could hide it.
      const zIndexOffset = selected ? SELECTED_PIN_Z_OFFSET : VENUE_PIN_Z_OFFSET;
      const existing = previous.get(venue.id);
      if (existing) {
        previous.delete(venue.id);
        if (existing.options.icon !== icon) {
          existing.setIcon(icon);
          existing.setZIndexOffset(zIndexOffset);
        }
        this.venueMarkers.set(venue.id, existing);
        continue;
      }
      const marker = L.marker([venue.latitude, venue.longitude], { icon, zIndexOffset, title: venue.name }).addTo(map);
      marker.on('click', () => this.selectVenue(venue, marker.getLatLng()));
      this.venueMarkers.set(venue.id, marker);
    }
    previous.forEach((marker) => marker.remove());
    this.openPendingVenue();
  }

  /** The card of the venue a venue's page sent the visitor here to see
   * (takePageRequests), once its badge is on the map: right away, or when its
   * city's venues come in. */
  private openPendingVenue(): void {
    const id = this.pendingVenueId;
    const marker = id ? this.venueMarkers.get(id) : undefined;
    const venue = marker && untracked(() => this.visibleVenues()).find((place) => place.id === id);
    if (!marker || !venue) return;
    this.pendingVenueId = null;
    this.selectVenue(venue, marker.getLatLng());
  }

  /** Opens the venue's card in the sheet (in place of an open event's: one
  card at a time), unfolding it if it was pulled down. Its page is one tap
  further, on the card. */
  private selectVenue(venue: VenueMapPinDto, position: LatLng): void {
    this.closeEvent();
    this.selectedVenue.set(venue);
    this.sheetComponent()?.unfold();
    this.centerOn(position);
  }

  /** "Intorno a me". The position never leaves the browser — it only moves
  the map, and the events around the visitor come from searching that area,
  one request for the tap. */
  protected async locateMe(): Promise<void> {
    if (this.locating()) return;
    this.clearLocateMessage();
    const result = await this.userLocation.locate();
    if (result.ok) this.showUserPosition(result.position);
    else this.showLocateMessage(result.message);
  }

  /** Drops the "you are here" dot at `position` (plus its accuracy circle when
  the fix is precise enough to be worth drawing — see PRECISE_FIX_METERS),
  then moves the map there and searches it. */
  private showUserPosition(position: UserPosition): void {
    const L = this.leaflet;
    const map = this.map;
    if (!L || !map) return;

    const point = L.latLng(position.lat, position.lng);
    // Outside MAP_BOUNDS, or with the flag outside the nearest open city's
    // reach, the map couldn't pan there anyway (it would stop at the edge
    // with the dot off screen), so say why instead. Inside, the map locks to
    // that city: the visitor may be in another one than the app's.
    const near = this.cityPickerOn ? this.openCityNear(position) : null;
    const reach = near ? toCorners(cityReach(near)) : this.maxBounds;
    if (!L.latLngBounds(reach).contains(point)) {
      this.userLocationLayer?.remove();
      this.userLocationLayer = null;
      const cities = this.cityPickerOn ? this.currentCity.cities() : [];
      this.showLocateMessage(
        cities.length
          ? `Per ora siamo solo a: ${cities.map((city) => city.name).join(', ')}.`
          : 'Per ora la mappa copre solo la Lombardia.',
      );
      return;
    }
    if (near) this.lockTo(near);

    const precise = position.accuracy <= PRECISE_FIX_METERS;
    const dot = L.marker(point, {
      icon: L.divIcon({
        className: 'user-location',
        html: '<span class="user-location-dot"></span>',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      }),
      interactive: false,
      keyboard: false,
      zIndexOffset: USER_LOCATION_Z_OFFSET,
    });

    const layers: Layer[] = [dot];
    if (precise) {
      layers.unshift(
        L.circle(point, {
          radius: position.accuracy,
          stroke: false,
          fillColor: USER_LOCATION_COLOR,
          fillOpacity: 0.15,
          interactive: false,
        }),
      );
    }
    this.userLocationLayer?.remove();
    this.userLocationLayer = L.layerGroup(layers).addTo(map);

    this.searchAfterMove();
    if (precise) {
      // toBounds takes the square's side, so twice the radius: the whole
      // circle fits, inside the part of the map the floating UI leaves free.
      const { top, bottom, left } = this.insets();
      map.fitBounds(point.toBounds(position.accuracy * 2), {
        maxZoom: LOCATE_MAX_ZOOM,
        paddingTopLeft: [left, top],
        paddingBottomRight: [0, bottom],
      });
    } else {
      map.setView(point, LOCATE_APPROX_ZOOM);
      const km = Math.round(position.accuracy / 1000);
      this.showLocateMessage(`Posizione approssimativa (±${km} km): sul telefono, con il GPS, è molto più precisa.`);
    }
  }

  private showLocateMessage(message: string): void {
    this.clearLocateMessage();
    this.locateMessage.set(message);
    this.locateMessageTimer = setTimeout(() => this.locateMessage.set(null), LOCATE_MESSAGE_MS);
  }

  private clearLocateMessage(): void {
    if (this.locateMessageTimer) clearTimeout(this.locateMessageTimer);
    this.locateMessageTimer = null;
    this.locateMessage.set(null);
  }

  /** Switching layers is the visitor asking for places: their city in view
  is fetched right away (once — see loadVenues). Events coming back just
  show what the last search found; if the view has moved on since,
  "Cerca in questa zona" is there for it. */
  protected selectLayer(layer: MapLayer): void {
    if (layer === this.mapLayer()) return;
    const hadVenues = this.showVenues();
    this.mapLayer.set(layer);

    if (!hadVenues && this.showVenues()) {
      this.venuesError.set(false);
      this.loadVenuesInView();
    }
    // Places hidden: their open card goes with them — on the schools layer,
    // unless it's a school's.
    const venue = this.selectedVenue();
    if (venue && (!this.showVenues() || (layer === 'schools' && venue.type !== 'SCHOOL'))) {
      this.selectedVenue.set(null);
    }
    if (!this.showEvents()) {
      // Events hidden: drop any in-flight fetch and the open event card.
      this.eventsRequest?.unsubscribe();
      this.loading.set(false);
      this.closeEvent();
    } else if (this.searchedBounds() === null && !this.loading()) {
      // Never searched for events yet (the page opened on places only).
      this.searchArea();
    }
  }

  /** "Città" in the filters: a jump, searched on arrival. */
  protected goToCity(city: CityDto): void {
    const map = this.map;
    if (!map) return;
    this.filtersOpen.set(false);
    this.searchAfterMove();
    map.setView([city.latitude, city.longitude], DEFAULT_ZOOM);
  }

  /** The app's city was picked (the effect in the constructor): the map goes there, also when it's the same
   * city again but the map is looking elsewhere (panned away). Before the map is built, initMap opens on it;
   * detached, it waits for onRouteAttached, as a detached map measures 0×0. */
  private followCity(city: CityDto): void {
    if (!this.map || (city.id === this.shownCityId && this.viewCity()?.id === city.id)) return;
    if (this.onScreen) this.showCity(city);
    else this.pendingCity = city;
  }

  /** Keeps the map to `city` (flag cityPicker): it pans no further than its reach (cityReach) and zooms
   * out no further than its zone (limitZoomOut), so the backend is never asked for more than one city.
   * Called before the map moves there: Leaflet clamps every move to the bounds already in place. */
  private lockTo(city: CityDto): void {
    const L = this.leaflet;
    const map = this.map;
    if (!L || !map || this.lockedCity?.id === city.id) return;
    this.lockedCity = city;
    this.maxBounds = toCorners(cityReach(city));
    // The options alone, not setMaxBounds/setMinZoom: those move the map on the spot, and a jump between
    // cities resets the view at once, firing the moveend searchAfterMove waits for, before the caller's
    // move: it would search the edge of the new reach. The caller's move keeps to both.
    map.options.maxBounds = L.latLngBounds(this.maxBounds);
    map.options.minZoom = this.zoomOutLimit() ?? map.options.minZoom;
  }

  /** The open city nearest `point`, however far: the one the map locks to for a view kept from before, a
   * pin sent from an event's page, the GPS. Null without open cities (they failed to load). */
  private openCityNear(point: GeoPoint): CityDto | null {
    return nearestCity(this.currentCity.cities(), point, Infinity);
  }

  private lockToCityAt([lat, lng]: [number, number]): void {
    const city = this.openCityNear({ lat, lng });
    if (city) this.lockTo(city);
  }

  /** On a 'resize': a turned phone or a wider window fits the city's zone at another zoom. */
  private limitZoomOut(): void {
    const zoom = this.zoomOutLimit();
    if (zoom !== null) this.map?.setMinZoom(zoom);
  }

  /** How far out the map zooms: where the locked city's zone (cityBounds, what /lista loads) fits the
   * screen. Past it the reach no longer fills the screen and Leaflet holds the city in the middle. Null
   * without a lock, or while the map measures 0×0 (detached: see onRouteAttached), which would let it zoom
   * out all the way. */
  private zoomOutLimit(): number | null {
    const map = this.map;
    const city = this.lockedCity;
    if (!map || !city) return null;
    const size = map.getSize();
    if (!size.x || !size.y) return null;
    // getBoundsZoom never answers below the current minZoom: unset while it measures, a phone turned back
    // upright (it fits the zone further out) gets its lower minimum instead of keeping the landscape one.
    const current = map.options.minZoom;
    map.options.minZoom = undefined;
    const zoom = map.getBoundsZoom(toCorners(cityBounds(city)));
    map.options.minZoom = current;
    return zoom;
  }

  /** A jump to a city, searched on arrival. The open card (event or venue) closes, as ✕ does: it belongs
   * to the city left behind. */
  private showCity(city: CityDto): void {
    this.closeDetail();
    this.searchAfterMove();
    this.fitCity(city);
  }

  /** The city by zone (citta-plan.md C6c): its centre and near hinterland (cityViewBounds), in the part of
   * the map the floating UI leaves free, no closer than the old city view (DEFAULT_ZOOM). */
  private fitCity(city: CityDto): void {
    this.shownCityId = city.id;
    if (this.cityPickerOn) this.lockTo(city);
    const { top, bottom, left } = this.insets();
    this.map?.fitBounds(toCorners(cityViewBounds(city)), {
      maxZoom: DEFAULT_ZOOM,
      paddingTopLeft: [left, top],
      paddingBottomRight: [0, bottom],
    });
  }

  /** The sheet's close: whichever card is open, event or venue. */
  protected closeDetail(): void {
    this.closeEvent();
    this.selectedVenue.set(null);
  }

  private closeEvent(): void {
    this.selectedEvent.set(null);
    this.mapViewState.selectedEventId = null;
  }

  /** Signed out, the engagement service refuses the toggle and the login
  dialog opens instead. */
  protected toggleGoing(event: EventCardDto): void {
    if (!this.engagement.toggleGoing(event.id)) this.authOpen.set(true);
  }

  protected toggleLike(event: EventCardDto): void {
    if (!this.engagement.toggleLike(event.id)) this.authOpen.set(true);
  }

  /** Optimistic +1/-1 on a displayed count field (likes or going), applied to
  both the events list and the open card so the UI updates instantly without
  a refetch. Said here or on any other page while the map was off screen, and
  undone if the backend refuses it (EventEngagementService.changes). The card
  is updated on its own, not from the list: after a search its event may no
  longer be among the fetched ones. */
  private adjustCount({ eventId, field, delta }: EngagementChange): void {
    const bump = (event: EventCardDto): EventCardDto => withCountChange(event, field, delta, this.ownFace());

    this.events.update((events) =>
      events.map((event) => (event.id === eventId ? bump(event) : event)),
    );

    const selected = this.selectedEvent();
    if (selected?.id === eventId) this.selectedEvent.set(bump(selected));
  }
}
