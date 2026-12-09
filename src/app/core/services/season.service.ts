import { PLATFORM_ID, Service, afterNextRender, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FEATURE_FLAGS } from '../config/feature-flags';
import { halloweenNightOf, nightOf, nightOn, yearOf } from '../utils/event-filters';
import { FeatureFlagService } from './feature-flag.service';

/** The looks the navbar can be dressed up in. */
type Season = 'halloween' | 'natale';

/** When each season is on, every year, first and last night included:
 * [month, day], month 0 = January (9 is October). One that ends before it
 * starts runs across the year's end (Natale: 1 December to the Epiphany). */
const SEASONS: readonly { season: Season; start: [number, number]; end: [number, number] }[] = [
  { season: 'halloween', start: [9, 20], end: [10, 2] },
  { season: 'natale', start: [11, 1], end: [0, 6] },
];

/** 'off' once the visitor has stopped Natale's snow from the menu (same family as ThemeService's key). */
const SNOW_KEY = 'ballastasera.snow';

function isSeason(value: string | null): value is Season {
  return SEASONS.some(({ season }) => season === value);
}

/**
 * The season the navbar is dressed up for, if any — Halloween, Natale — each
 * between its dates in SEASONS: on by itself and off by itself, no deploy either way.
 * Applied as `data-season` on <html> (its touches reach past app-navbar, as
 * data-theme's do: the Tu tab's page), which season-halloween.css and
 * season-natale.css style off; the navbar adds its few pieces (shared/season,
 * the logo's own) while one is on, and the lists of nights their Halloween chip
 * (DateRangeChips). ?stagione=halloween or ?stagione=natale turns one on any day,
 * to try it out; the seasonalThemes flag turns them off altogether.
 *
 * Read in the browser only, after the first render: the pages are
 * prerendered, so a season decided at build time would stay baked into them,
 * and one set before hydration would make the client disagree with that
 * markup (same pitfall as InstallPromptService).
 */
@Service()
export class SeasonService {
  private readonly featureFlags = inject(FeatureFlagService);

  /** The season on, and tonight (nightOf's numbering): set only once it's found to be one. */
  private readonly on = signal<{ season: Season; tonight: number } | null>(null);

  readonly halloween = computed(() => this.on()?.season === 'halloween');

  readonly natale = computed(() => this.on()?.season === 'natale');

  /** Natale's snow and twinkling lights, until the visitor stops them from the menu: moving
   * decoration needs a way to stop it (WCAG 2.2.2). Remembered, and applied as `data-snow="off"`
   * on <html>, which season-natale.css reads. */
  private readonly snowOff = signal(false);
  readonly snowing = computed(() => !this.snowOff());

  /** This year's Halloween night (nightOf's numbering), while it's the season. */
  readonly halloweenNight = computed(() => {
    const on = this.on();
    return on?.season === 'halloween' ? halloweenNightOf(on.tonight) : null;
  });

  /** Nights to go to Halloween's: 0 on the night itself, null once it's past. */
  readonly nightsToHalloween = computed(() => {
    const tonight = this.on()?.tonight;
    const halloween = this.halloweenNight();
    if (tonight === undefined || halloween === null || tonight > halloween) return null;
    return halloween - tonight;
  });

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID)) || !this.featureFlags.isEnabled(FEATURE_FLAGS.seasonalThemes)) return;

    afterNextRender(() => {
      const tonight = nightOf(Date.now());
      const forced = new URLSearchParams(location.search).get('stagione');
      const season = isSeason(forced) ? forced : seasonOf(tonight);
      if (!season) return;

      this.on.set({ season, tonight });
      document.documentElement.setAttribute('data-season', season);
      if (season === 'natale') this.applySnow(readSnowOff());
    });
  }

  /** The menu's "Neve" switch. */
  toggleSnow(): void {
    const off = !this.snowOff();
    this.applySnow(off);
    try {
      if (off) localStorage.setItem(SNOW_KEY, 'off');
      else localStorage.removeItem(SNOW_KEY);
    } catch {
      // Storage blocked: stopped for this visit, just not remembered.
    }
  }

  private applySnow(off: boolean): void {
    this.snowOff.set(off);
    if (off) document.documentElement.setAttribute('data-snow', 'off');
    else document.documentElement.removeAttribute('data-snow');
  }
}

/** The season a night falls in, if any. */
export function seasonOf(night: number): Season | null {
  const year = yearOf(night);
  const on = SEASONS.find(({ start, end }) => {
    const first = nightOn(year, ...start);
    const last = nightOn(year, ...end);
    // Across the year's end, the night is in it from its start to 31 December, or from 1 January to its end.
    return first <= last ? night >= first && night <= last : night >= first || night <= last;
  });
  return on?.season ?? null;
}

function readSnowOff(): boolean {
  try {
    return localStorage.getItem(SNOW_KEY) === 'off';
  } catch {
    return false;
  }
}
