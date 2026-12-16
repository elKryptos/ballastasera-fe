import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { EmbedKind, MediaEmbed } from '../../shared/media-embed/media-embed';
import { MapSnapshot } from '../../shared/map-snapshot/map-snapshot';
import { InstallBanner } from '../../shared/install-banner/install-banner';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { TranslocoService, TranslocoPipe } from '@jsverse/transloco';
import { writeLangCookie } from '../../core/i18n/lang-cookie';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { EventCardDto } from '../../core/models/event.model';
import { EventPinIcon } from '../../shared/event-filters/pin-icons';
import { CitiesService } from '../../core/services/cities.service';
import { CurrentCityService } from '../../core/services/current-city.service';
import { CityEventsService } from '../../core/services/city-events.service';
import { DAY_MS, capitalize, eventNight, nightOf, nightOn } from '../../core/utils/event-filters';
import { addressPrimary, addressTown, formatClock, formatPrice, isOverAt } from '../../core/utils/event-format';
import { SeasonService } from '../../core/services/season.service';
import { NataleLights, NataleSnow } from '../../shared/season/natale';

/** Nights the panel lists for a day; the rest are a "+ N" and the Serate tab. */
const PANEL_ROWS = 4;
/** Days the panel offers, from tonight on: the ones that have nights. */
const PANEL_DAYS = 4;
/** Flyers in the phones' strip of next nights; the rest are on the Serate tab. */
const STRIP_NIGHTS = 10;
/** Nights a day needs for the strip to be that day's alone. */
const STRIP_MIN_DAY = 3;
/** The weekday on a day's chip, in the page's language. */
const LOCALES: Record<string, string> = { it: 'it-IT', en: 'en-GB', es: 'es-ES' };

/** One day of the panel: its night (nightOf) and its nights, earliest first. */
interface PanelDay {
  night: number;
  nights: EventCardDto[];
}

interface PartnerCard {
  /** Which drawing sits on top of the card when there is nothing else to show. */
  art: 'venue' | 'school' | 'events';
  label: string;
  copy: string;
  /**
   * Self-hosted clip in public/social/, e.g. '/social/locali.mp4'. Takes over
   * from `reel` the moment it's set — drop the file at that exact path and the
   * card switches on its own, no other change needed.
   */
  video?: string;
  /** Poster frame for `video`, e.g. '/social/locali.jpg'. Shown before play. */
  poster?: string;
  /** Instagram shortcode from instagram.com/p|reel/<shortcode>/. Used with permission. */
  reel?: string;
  /** Title read out for the reel's play card. Required when `reel` is set. */
  reelTitle?: string;
  /** Real creator credit shown under the card, e.g. "Marisella Maritato". */
  creditName?: string;
  /** Their handle, without the @. Links to instagram.com/<handle>. */
  creditHandle?: string;
}

interface MediaItem {
  kind: EmbedKind;
  /** YouTube video id, or the Instagram shortcode from instagram.com/p/<shortcode>/. */
  mediaId: string;
  title: string;
  credit: string;
  /** Replaces the default line under the title on the play card. */
  hint?: string;
  /** Optional self-hosted thumbnail in public/, e.g. '/social/tunnel.jpg'. */
  poster?: string;
}

@Component({
  selector: 'app-landing',
  imports: [RouterLink, NgTemplateOutlet, MediaEmbed, TranslocoPipe, SidebarPushDirective, InstallBanner, MapSnapshot, EventPinIcon, NataleLights, NataleSnow],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing implements AfterViewInit, OnDestroy {
  private readonly flags = inject(FeatureFlagService);

  // Keeps the redesigned navbar + sign-in dialog off the public site
  // until it's signed off on staging — see environment.staging.ts. The
  // production header below stays byte-for-byte what already shipped.
  protected readonly showNewNavbar = this.flags.isEnabled(FEATURE_FLAGS.navbarAuth);

  /** Natale's snow between the glow and the page, and its lights over the hero on phones
   * (shared/season), only in its season: the prerendered home stays as it is. */
  protected readonly natale = inject(SeasonService).natale;

  private readonly transloco = inject(TranslocoService);

  protected isActiveLang(lang: string): boolean {
    return this.transloco.getActiveLang() === lang;
  }

  protected setLang(lang: string): void {
    this.transloco.setActiveLang(lang);
    writeLangCookie(lang);
  }

  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private revealObserver?: IntersectionObserver;
  /** Aborts the pointer listener of the ambient parallax — see ngOnDestroy. */
  private readonly listenerAbort = new AbortController();

  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  ngAfterViewInit(): void {
    this.setupRevealAnimations();
    if (this.isBrowser && !this.prefersReducedMotion()) {
      this.setupAmbientParallax();
    }
  }

  private prefersReducedMotion(): boolean {
    return this.isBrowser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * The hero's "rise" cascade only plays on load, so anything below the fold
   * — reached by scrolling, not by that initial timer — never got it. This
   * mirrors the same entrance for every `.reveal` section as it comes into view.
   */
  private setupRevealAnimations(): void {
    const host = this.elementRef.nativeElement as HTMLElement;
    const targets: NodeListOf<HTMLElement> = host.querySelectorAll('.reveal');
    if (!targets.length || typeof IntersectionObserver === 'undefined') {
      return;
    }

    if (this.prefersReducedMotion()) {
      targets.forEach((el) => el.classList.add('in-view'));
      return;
    }

    this.revealObserver = new IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0, rootMargin: '0px 0px -5% 0px' },
    );

    targets.forEach((el) => this.revealObserver!.observe(el));
  }

  /**
   * Drifts the fixed ambient glow (see .glow in landing.css) a few percent
   * with the cursor, set on the host element so .glow — a child — picks up
   * --mx/--my through ordinary CSS inheritance. rAF-throttled since
   * pointermove can fire far faster than the screen repaints.
   */
  private setupAmbientParallax(): void {
    const host = this.elementRef.nativeElement as HTMLElement;
    let frame = 0;

    document.addEventListener(
      'pointermove',
      (event: PointerEvent) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          host.style.setProperty('--mx', String(event.clientX / window.innerWidth));
          host.style.setProperty('--my', String(event.clientY / window.innerHeight));
        });
      },
      { passive: true, signal: this.listenerAbort.signal },
    );
  }

  ngOnDestroy(): void {
    this.revealObserver?.disconnect();
    this.listenerAbort.abort();
  }

  /**
   * Empty this array and the "Si balla così" section drops out of the page.
   *
   * Only post content you own or have been given permission to use — a public
   * account is not a licence, the copyright stays with whoever shot it.
   * `kind: 'instagram'` takes the shortcode from instagram.com/p/<shortcode>/.
   */
  protected readonly media: MediaItem[] = [
    {
      kind: 'youtube',
      mediaId: 'p_pU5sSRSPA',
      title: 'Guarda come si balla la bachata',
      credit: '@ballastasera',
      hint: 'Premi play — parte con l’audio',
    },
  ];

  /** "Come funziona": its third step is about who else goes, and the count links to the lessons. */
  protected readonly socialOn = this.flags.isEnabled(FEATURE_FLAGS.social);
  protected readonly learnOn = this.flags.isEnabled(FEATURE_FLAGS.learnToDancePage);

  /**
   * One bar of bachata, split the way it is danced: four beats travelling right,
   * four travelling left. Beats 4 and 8 are the tap, not a step.
   */
  protected readonly phrases = [
    { direction: 'count.right', beats: [1, 2, 3, 4] },
    { direction: 'count.left', beats: [5, 6, 7, 8] },
  ];

  /**
   * Who the "stiamo arrivando" pitch is addressed to, one card each.
   *
   * The clips are friends' content, used with their permission — the credit
   * under each card links to their real profile, not ours. Until the mp4s
   * below exist on disk, each card falls back to the live Instagram embed.
   */
  protected readonly partners: PartnerCard[] = [
    {
      art: 'events',
      video: '/social/eventi.mp4',
      poster: '/social/eventi.jpg',
      reel: 'DbEFvfVMo7N',
      reelTitle: 'partners.events.reelTitle',
      creditName: 'MILATINO Milano',
      creditHandle: 'milatino2.0',
      label: 'partners.events.label',
      copy: 'partners.events.copy',
    },
    {
      art: 'venue',
      video: '/social/locali.mp4',
      poster: '/social/locali.jpg',
      reel: 'DbgIhnLiFAH',
      reelTitle: 'partners.venue.reelTitle',
      creditName: 'Marisella Maritato',
      creditHandle: 'marisellamaritato',
      label: 'partners.venue.label',
      copy: 'partners.venue.copy',
    },
    {
      art: 'school',
      video: '/social/scuole.mp4',
      poster: '/social/scuole.jpg',
      reel: 'DW1MUthDGAb',
      reelTitle: 'partners.school.reelTitle',
      creditName: 'Noelia Otero',
      creditHandle: 'noeliaoterobs',
      label: 'partners.school.label',
      copy: 'partners.school.copy',
    },
  ];

  /**
   * Indices whose self-hosted clip 404'd — falls back to the Instagram embed
   * for that card. Lets the video paths above sit ready before the files do.
   */
  protected readonly videoErrors = signal(new Set<number>());

  protected onVideoError(index: number): void {
    this.videoErrors.update((set) => new Set(set).add(index));
  }

  protected readonly year = new Date().getFullYear();

  /** From 1 December to New Year's Day, the card leading to the Capodanno page, with its year
   * ("Capodanno 2027" is the night of 31 December 2026). Decided in the browser only, after the first
   * render: the home is prerendered, so a season decided at build time would stay baked into it,
   * and one set before hydration would make the client disagree with that markup. */
  protected readonly holidays = signal<{ year: number } | null>(null);

  constructor() {
    afterNextRender(() => {
      const today = new Date();
      if (today.getMonth() === 11) this.holidays.set({ year: today.getFullYear() + 1 });
      else if (today.getMonth() === 0 && today.getDate() === 1) this.holidays.set({ year: today.getFullYear() });
      this.loadNights();
    });
  }

  // ---------- the nights panel ----------

  private readonly cities = inject(CitiesService);
  private readonly currentCity = inject(CurrentCityService);
  private readonly cityPickerOn = this.flags.isEnabled(FEATURE_FLAGS.cityPicker);
  private readonly cityEvents = inject(CityEventsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cityId = signal<number | null>(null);
  protected readonly nightsFailed = signal(false);
  /** The panel's clock: when its nights came in, which is what "tonight" is measured from. */
  private readonly now = signal(Date.now());

  /**
   * The city's nights still to come, earliest first, from the cache every list shares (CityEventsService):
   * null until they're in. Asked for in the browser only, after the first render: the home is
   * prerendered once per build, so nights fetched there would be baked into it and stale by the next
   * day — the prerendered page keeps the panel's empty shape instead, and its links.
   */
  private readonly upcoming = computed(() => {
    const id = this.cityId();
    const entry = id === null ? undefined : this.cityEvents.entries().get(id);
    if (!entry) return null;
    const now = this.now();
    return entry.events
      .filter((event) => !isOverAt(event, now))
      .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  });

  protected readonly nightsLoading = computed(() => this.upcoming() === null && !this.nightsFailed());
  protected readonly upcomingCount = computed(() => this.upcoming()?.length ?? 0);

  /** The first PANEL_DAYS days with nights, from tonight. */
  protected readonly days = computed<PanelDay[]>(() => {
    const byNight = new Map<number, EventCardDto[]>();
    const now = this.now();
    for (const event of this.upcoming() ?? []) {
      const night = eventNight(event, now);
      byNight.set(night, [...(byNight.get(night) ?? []), event]);
    }
    return [...byNight.entries()]
      .sort(([a], [b]) => a - b)
      .slice(0, PANEL_DAYS)
      .map(([night, nights]) => ({ night, nights }));
  });

  /** The day a chip picked; the first day with nights until one is. */
  protected readonly pickedNight = signal<number | null>(null);
  protected readonly day = computed(() => {
    const days = this.days();
    return days.find((day) => day.night === this.pickedNight()) ?? days[0] ?? null;
  });
  protected readonly shownNights = computed(() => this.day()?.nights.slice(0, PANEL_ROWS) ?? []);
  protected readonly moreCount = computed(() => Math.max(0, (this.day()?.nights.length ?? 0) - PANEL_ROWS));

  /** Phones: the strip's day, as in "Venerdì 4 · 6 serate": the first day with nights, when it has
   * enough of them to fill the strip; null when it doesn't, and the strip runs on into the next days. */
  protected readonly stripDay = computed(() => {
    const first = this.days()[0];
    return first && first.nights.length >= STRIP_MIN_DAY ? first : null;
  });

  /** Phones: the strip of flyers under the H1, the strip's day or the next nights whatever their day. */
  protected readonly nextNights = computed(() =>
    (this.stripDay()?.nights ?? this.upcoming() ?? []).slice(0, STRIP_NIGHTS),
  );

  /** The night "Come funziona" slides to Ci vado: the first coming up with a flyer. */
  protected readonly demoNight = computed(() => (this.upcoming() ?? []).find((event) => event.flyerUrl) ?? null);

  /** The place on the phones' map card: the next night's venue, its flyer if there is one. */
  protected readonly featured = computed(() => (this.upcoming() ?? []).find((event) => event.venueName) ?? null);

  /** In December, the Capodanno card's flyer: the first of the 31st's nights that has one. */
  protected readonly eveFlyer = computed(() => {
    const season = this.holidays();
    if (!season) return null;
    const eve = nightOn(season.year - 1, 11, 31);
    return (
      (this.upcoming() ?? []).find((event) => event.flyerUrl && nightOf(Date.parse(event.startAt)) === eve)?.flyerUrl ?? null
    );
  });

  /** The nights of the app's city (CurrentCityService) with the flag cityPicker, else Milano's. Never asks
   * "Dove balli?": the home is where shared links land (citta-plan.md C4). */
  private loadNights(): void {
    const city$ = this.cityPickerOn
      ? this.currentCity.resolve()
      : this.cities.getCities().pipe(map((list) => list.find((city) => city.slug === 'milano') ?? list[0]));
    city$
      .pipe(
        switchMap((city) => {
          if (!city) throw new Error('No city');
          this.now.set(Date.now());
          this.cityId.set(city.id);
          return this.cityEvents.load(city);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({ error: () => this.nightsFailed.set(true) });
  }

  /** A chip's day: "Stasera", "Domani" (null: the template's, translated), then the weekday this week,
   * and past it the date too ("Ven 11 dic"), so two Fridays never read the same. In the page's language. */
  protected dayLabel(night: number): string | null {
    const tonight = nightOf(this.now());
    if (night === tonight || night === tonight + 1) return null;
    const locale = LOCALES[this.transloco.getActiveLang()] ?? 'it-IT';
    const options: Intl.DateTimeFormatOptions =
      night - tonight < 7 ? { weekday: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' };
    return capitalize(new Date(night * DAY_MS).toLocaleDateString(locale, { ...options, timeZone: 'UTC' }).replace(/\./g, ''));
  }

  /** The night an event belongs to (eventNight), for its day's name. */
  protected nightOfEvent(event: EventCardDto): number {
    return eventNight(event, this.now());
  }

  /** The town before the day on the map card's place: "Pioltello · ", or nothing. */
  protected townOf(event: EventCardDto): string {
    const town = addressTown(event.address);
    return town ? `${town} · ` : '';
  }

  protected isTonight(night: number): boolean {
    return night === nightOf(this.now());
  }

  protected clock(event: EventCardDto): string {
    return formatClock(event.startAt);
  }

  /** What it costs, when it says: "Gratis" is the template's, in the page's language. */
  protected price(event: EventCardDto): string | null {
    return event.free || event.price == null ? null : formatPrice(event);
  }

  /** After the venue's name, its town: " · Pioltello"; with no venue, the town or the street. */
  protected placeAfterVenue(event: EventCardDto): string {
    const town = addressTown(event.address);
    if (event.venueName) return town ? ` · ${town}` : '';
    return town ?? addressPrimary(event.address);
  }

  protected isHeld(beat: number): boolean {
    return beat % 4 === 0;
  }
}
