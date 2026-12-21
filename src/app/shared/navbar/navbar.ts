import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { HlmSidebarImports, HlmSidebarService } from '@spartan-ng/helm/sidebar';
import { AuthModal } from '../auth-modal/auth-modal';
import { AuthService } from '../../core/services/auth.service';
import { watchOrganizerRequest } from '../../core/services/organizer-request-watcher';
import { NotificationsService } from '../../core/services/notifications.service';
import { OrganizerRequestsService } from '../../core/services/organizer-requests.service';
import { watchUnreadNotifications } from '../../core/services/notifications-watcher';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { initialOf } from '../../core/utils/initials';
import { SeasonService } from '../../core/services/season.service';
import { NavIcon } from '../nav-icon/nav-icon';
import { HalloweenBats, HalloweenWeb } from '../season/halloween';
import { NataleLights, NataleSnow, injectNataleLed } from '../season/natale';
import { NavMenu } from './nav-menu/nav-menu';
import { CityPicker } from '../city-picker/city-picker';
import { ANY_TAB, injectBellLabel, injectPublishUrl } from './nav-state';
import { ContributeSheet } from './contribute-sheet/contribute-sheet';
import { TabBarState } from './tab-bar-state';
import { ContributeBarState } from '../contribute-bar/contribute-bar-state';

/**
 * Site navigation. On phones: a top bar (the logo, the "+" to publish for organizers and admins, the
 * bell) and a bottom bar (Serate, Mappa, Amici, Le tue serate, Tu), the rest of the menu being the Tu
 * tab's page. From md up: a Spartan sidebar, an icon rail that expands, holding the same menu
 * (NavMenu). Owns the sign-in dialog the bars and the rail open. Mounted once, by NavLayout, for every
 * page that has the navigation.
 */
@Component({
  selector: 'app-navbar',
  imports: [
    ContributeSheet,
    HlmSidebarImports,
    NgTemplateOutlet,
    AuthModal,
    RouterLink,
    RouterLinkActive,
    NavIcon,
    NavMenu,
    HalloweenBats,
    HalloweenWeb,
    NataleSnow,
    NataleLights,
    CityPicker,
  ],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar {
  private readonly auth = inject(AuthService);
  private readonly featureFlags = inject(FeatureFlagService);
  private readonly sidebarService = inject(HlmSidebarService);
  private readonly seasonService = inject(SeasonService);
  private readonly requests = inject(OrganizerRequestsService);

  protected readonly authOpen = signal(false);
  /** Where signing in leads back to: the tab that asked for it, or where it was opened. */
  protected readonly authReturnUrl = signal<string | null>(null);

  protected readonly currentUser = this.auth.currentUser;
  protected readonly isAuthenticated = this.auth.isAuthenticated;
  protected readonly initial = computed(() => initialOf(this.currentUser()?.displayName));

  protected readonly mapEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.mapPage);
  protected readonly listEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.eventListPage);
  /** Following and friends (docs/social-fe.md): the Amici tab and the bell with its number. */
  protected readonly socialEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.social);
  /** The app's city (citta-plan.md): "Dove balli?" lives here, once for every page. */
  protected readonly cityPickerOn = this.featureFlags.isEnabled(FEATURE_FLAGS.cityPicker);
  protected readonly publishUrl = injectPublishUrl();
  /** The «+» for whoever doesn't publish (a user, someone signed out): «Cosa vuoi segnalare?» (D18). */
  protected readonly contributeEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.communitySubmissions);
  /** «Cosa manca?», opened here or by a page (an empty day of Serate). */
  protected readonly contribute = inject(ContributeBarState);
  protected readonly contributeBarPassed = this.contribute.passed.asReadonly();
  protected readonly unread = inject(NotificationsService).unread;
  protected readonly bellLabel = injectBellLabel();
  /** The Tu tab's dot: the organizer request was turned down and that's still to be seen there. */
  protected readonly requestNews = computed(() => this.requests.unseenRefusal() !== null);
  /** Phones: the rail isn't made (see navbar.html). */
  protected readonly isMobile = this.sidebarService.isMobile;
  /** The map's open card has the bottom bar step aside (TabBarState); Serate's scroll, out of the way. */
  protected readonly tabBarHidden = inject(TabBarState).hidden;
  protected readonly tabBarAway = inject(TabBarState).away;
  /** "Le tue serate" and "Amici" stay marked on any of their tabs (?tab=…). */
  protected readonly anyTab = ANY_TAB;

  /** Halloween's extras in the bar and the rail (shared/season), there only in its season. */
  protected readonly halloween = this.seasonService.halloween;
  /** Natale's snow (the page, the bar, the rail) and the rail's lights (shared/season), only in its season. */
  protected readonly natale = this.seasonService.natale;

  constructor() {
    // Here, not in the "Organizza" card: the card only exists while the rail or the Tu tab is showing.
    watchOrganizerRequest();
    // The bell's number, for as long as the app is open.
    watchUnreadNotifications();
    // Natale: the logo's drop changes colour, as a Christmas LED.
    injectNataleLed();
  }

  /** On the collapsed rail, a tap on anything that isn't a link or a button
   * itself (a row still waiting for its page, the language row, the avatar)
   * opens the rail to show that row in full. The theme row is a button: it
   * flips the theme right there. */
  protected expandRail(event: MouseEvent): void {
    const railCollapsed = this.sidebarService.state() === 'collapsed';
    if (!railCollapsed || (event.target as Element).closest('a, button')) return;
    this.sidebarService.setOpen(true);
  }

  protected openAuth(returnUrl: string | null = null): void {
    this.authReturnUrl.set(returnUrl);
    this.authOpen.set(true);
  }
}
