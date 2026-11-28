import { Signal, computed, inject } from '@angular/core';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { AuthService } from '../../core/services/auth.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { NotificationsService } from '../../core/services/notifications.service';

/**
 * Where "Pubblica una serata" leads, for the top bar's "+" and the menu's Gestione: the admin
 * publishes from their own list, where any organizer can be picked. Null for anyone else, and while
 * the nights' pages are off (eventManagementPage). Call from an injection context.
 */
export function injectPublishUrl(): Signal<string | null> {
  const auth = inject(AuthService);
  const enabled = inject(FeatureFlagService).isEnabled(FEATURE_FLAGS.eventManagementPage);
  return computed(() => {
    const role = auth.currentUser()?.role;
    if (!enabled || (role !== 'ORGANIZER' && role !== 'ADMIN')) return null;
    return role === 'ADMIN' ? '/admin/serate/nuova' : '/serate-pubblicate/nuova';
  });
}

/** The bell's accessible name, saying how many: "Avvisi, 3 nuovi". The top bar's and the rail's. */
export function injectBellLabel(): Signal<string> {
  const unread = inject(NotificationsService).unread;
  return computed(() => {
    const count = unread();
    if (!count) return 'Avvisi';
    return count === 1 ? 'Avvisi, 1 nuovo' : `Avvisi, ${count} nuovi`;
  });
}

/** routerLinkActiveOptions for "Le tue serate" and "Amici": marked on any of their tabs (?tab=…). The
 * bottom bar's and the menu's. */
export const ANY_TAB = { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' } as const;
