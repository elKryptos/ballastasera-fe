import { PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { EventsService } from '../../core/services/events.service';
import { ToastService } from '../../core/services/toast.service';

/** What a signed-out visitor tried on a row before being asked to sign in: Ci vado or Mi piace, on
 * which night. The Serate tab's rows and the Capodanno page's. */
export interface PendingNight {
  kind: 'going' | 'like';
  eventId: string;
  title: string;
}

/** sessionStorage: it outlives the trip to Google on this tab only. */
const KEY = 'ballastasera.pending-night';
/** Past this the visitor didn't sign in for it (closed the dialog, came back another time): dropped,
 * so a later login doesn't say Ci vado to a night they'd forgotten. */
const MAX_AGE_MS = 15 * 60 * 1000;

export function rememberPendingNight(night: PendingNight): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...night, at: Date.now() }));
  } catch {
    // Storage off: the sign-in still works, the visitor slides the row again after it.
  }
}

/** The night remembered, read once: whatever happens next, it isn't applied twice. */
export function takePendingNight(): PendingNight | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (!raw) return null;
    const { kind, eventId, title, at } = JSON.parse(raw) as PendingNight & { at: number };
    if (Date.now() - at > MAX_AGE_MS || (kind !== 'going' && kind !== 'like') || typeof eventId !== 'string') return null;
    return { kind, eventId, title: String(title ?? '') };
  } catch {
    return null;
  }
}

/** The sign-in's words for a row's Ci vado or Mi piace: which night it's for, and that it's kept. */
export function pendingNightSignInText(night: PendingNight): string {
  return night.kind === 'going'
    ? `Accedi con Google per dire che vai a «${night.title}»: la segniamo appena entri. Niente password da ricordare.`
    : `Accedi con Google per salvare «${night.title}» tra i tuoi Mi piace: la segniamo appena entri. Niente password da ricordare.`;
}

/**
 * Back from signing in for a row's Ci vado or Mi piace: done now, without sliding it again, and a
 * toast says so. Asked first whether it's so already (said on another device): the toggle would
 * otherwise take it back. Call it in a page's constructor; in the browser and signed in only.
 */
export function resumePendingNight(): void {
  if (!isPlatformBrowser(inject(PLATFORM_ID)) || !inject(AuthService).isAuthenticated()) return;
  const events = inject(EventsService);
  const engagement = inject(EventEngagementService);
  const toasts = inject(ToastService);
  const night = takePendingNight();
  if (!night) return;

  const going = night.kind === 'going';
  (going ? events.isGoing(night.eventId) : events.isFavorite(night.eventId)).subscribe({
    next: (on) => {
      if (!on && !(going ? engagement.toggleGoing(night.eventId) : engagement.toggleLike(night.eventId))) return;
      toasts.show(going ? `Fatto: vai a «${night.title}».` : `«${night.title}» è tra i tuoi Mi piace.`);
    },
    // The night may be gone, or the backend away: the row is there to slide again.
    error: () => undefined,
  });
}
