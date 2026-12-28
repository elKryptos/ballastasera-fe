import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { FEATURE_FLAGS } from '../../../core/config/feature-flags';
import { AVAILABLE_LANGS } from '../../../core/config/i18n';
import { writeLangCookie } from '../../../core/i18n/lang-cookie';
import { UserRole } from '../../../core/models/user.model';
import { AuthService } from '../../../core/services/auth.service';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { SeasonService } from '../../../core/services/season.service';
import { ThemeService } from '../../../core/services/theme.service';
import { initialOf } from '../../../core/utils/initials';
import { RailTooltip } from '../../directives/rail-tooltip.directive';
import { RoleDirective } from '../../directives/role.directive';
import { ContributeBarState } from '../../contribute-bar/contribute-bar-state';
import { NavIcon } from '../../nav-icon/nav-icon';
import { HalloweenCard } from '../../season/halloween';
import { injectMyOrganizerName } from '../my-organizer-name';
import { ANY_TAB, injectBellLabel, injectPublishUrl } from '../nav-state';
import { OrganizerMenuCard } from '../organizer-menu-card/organizer-menu-card';
import { CONTRIBUTE_URLS } from '../../../core/config/contribute';
import { PROPOSED_VENUES_VIEW } from '../../../core/config/venue-proposal';

/**
 * The menu itself, one for both places it shows: the desktop rail (variant "rail", inside the
 * Spartan sidebar, where it folds down to its icons) and the Tu tab, the phones' way to it (variant
 * "page"). The profile card, Organizza or Gestione, the theme and the language, and the footer are the
 * same in both; only the ways around differ — rows on the rail (Serate, Mappa, La tua scena, Scopri),
 * tiles on the Tu tab, where the bottom bar already leads to Serate, Mappa and Amici. Rows whose page
 * is off (a feature flag) are plain <div>s with the final look. Styles: the "menu" block of
 * styles.css (.drawer-*), global, read by both hosts.
 */
@Component({
  selector: 'app-nav-menu',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RailTooltip,
    RoleDirective,
    NavIcon,
    HalloweenCard,
    OrganizerMenuCard,
  ],
  templateUrl: './nav-menu.html',
  // Its rows lay out in the rail's (or the page's) own column, with its gaps.
  host: { class: 'contents' },
})
export class NavMenu {
  private readonly auth = inject(AuthService);
  private readonly featureFlags = inject(FeatureFlagService);
  private readonly themeService = inject(ThemeService);
  private readonly transloco = inject(TranslocoService);

  readonly variant = input.required<'rail' | 'page'>();
  /** "Accedi" was tapped: the host opens the sign-in dialog. */
  readonly signIn = output<void>();

  protected readonly currentUser = this.auth.currentUser;
  protected readonly isAuthenticated = this.auth.isAuthenticated;
  protected readonly initial = computed(() => initialOf(this.currentUser()?.displayName));
  protected readonly organizerName = injectMyOrganizerName();

  protected readonly mapEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.mapPage);
  protected readonly listEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.eventListPage);
  protected readonly learnEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.learnToDancePage);
  protected readonly schoolsEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.schoolListPage);
  /** The profile card opens "Il tuo account" (or, with the social features, "Il tuo profilo"). */
  protected readonly accountEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.accountPage);
  /** Following and friends (docs/social-fe.md): "Amici" and "Avvisi" are links, the bell has its number. */
  protected readonly socialEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.social);
  protected readonly profileUrl = this.socialEnabled ? '/il-tuo-profilo' : '/il-tuo-account';
  /** "Serate pubblicate" leads to the organizer's nights. */
  protected readonly eventManagementEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.eventManagementPage);
  /** «Contribuisci» (communitySubmissions, D18): a night or a venue to «segnalare», and the ones sent. */
  protected readonly contributeEnabled = this.featureFlags.isEnabled(FEATURE_FLAGS.communitySubmissions);
  protected readonly contributeUrls = CONTRIBUTE_URLS;
  /** «Cosa manca?», the navbar's sheet: opened by the rail's one «Segnala». */
  protected readonly contribute = inject(ContributeBarState);
  /** Gestione's «Le tue segnalazioni» opens on the venues: organizers publish their nights, they only propose venues. */
  protected readonly proposedVenuesView = PROPOSED_VENUES_VIEW;
  protected readonly publishUrl = injectPublishUrl();
  protected readonly managerRoles: UserRole[] = ['ORGANIZER', 'ADMIN'];

  protected readonly unread = inject(NotificationsService).unread;
  protected readonly bellLabel = injectBellLabel();

  /** "Le tue serate" is one row for both its tabs (?tab=mi-piace for the likes), Amici for its three. */
  protected readonly anyTab = ANY_TAB;

  protected readonly theme = this.themeService.theme;
  /** The theme row names the theme you're in. The switch itself stays "Tema scuro", on or off, for
   * screen readers. */
  protected readonly themeLabel = computed(() => (this.theme() === 'dark' ? 'Tema scuro' : 'Tema chiaro'));

  protected readonly langs = AVAILABLE_LANGS;
  protected readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  private readonly season = inject(SeasonService);
  /** Halloween's card under the profile (shared/season), there only in its season. */
  protected readonly halloween = this.season.halloween;
  /** Natale's "Neve" switch, under the theme's, there only in its season. */
  protected readonly natale = this.season.natale;
  protected readonly snowing = this.season.snowing;

  protected toggleTheme(): void {
    this.themeService.toggle();
  }

  protected toggleSnow(): void {
    this.season.toggleSnow();
  }

  protected setLang(lang: string): void {
    this.transloco.setActiveLang(lang);
    writeLangCookie(lang);
  }

  protected logout(): void {
    this.auth.logout().subscribe();
  }
}
