import { DestroyRef, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { EventsService } from '../../core/services/events.service';
import { ToastService } from '../../core/services/toast.service';
import { sessionDraft } from '../../core/utils/session-draft';

/** What a signed-out visitor tried on a row before being asked to sign in: Ci vado or Mi piace, on
 * which night. The Serate tab's rows and the Capodanno page's. */
export interface PendingNight {
  kind: 'going' | 'like';
  eventId: string;
  title: string;
}

/** The night kept for this tab only, across the trip to Google. Past 15 minutes the visitor didn't sign in
 * for it: dropped. So it is as soon as signing in is given up (the dialog closed, Google cancelled): a later
 * login, for something else, mustn't say Ci vado to it. */
export const pendingNight = sessionDraft<PendingNight>('ballastasera.pending-night', 15 * 60 * 1000);

/** The sign-in's words for a row's Ci vado or Mi piace: which night it's for, and that it's kept. */
function signInText(night: PendingNight): string {
  return night.kind === 'going'
    ? `Accedi con Google per dire che vai a «${night.title}»: la segniamo appena entri. Niente password da ricordare.`
    : `Accedi con Google per salvare «${night.title}» tra i tuoi Mi piace: la segniamo appena entri. Niente password da ricordare.`;
}

/** The sign-in dialog (app-auth-modal) of a page of rows: opened for a night, it says which, and keeps it
 * for after the login (resumePendingNight). */
export class NightSignIn {
  readonly open = signal(false);
  /** Null: the dialog's usual words. */
  readonly text = signal<string | null>(null);

  /** For a row's Ci vado or Mi piace, tried signed out. */
  askFor(night: PendingNight): void {
    pendingNight.keep(night);
    this.show(signInText(night));
  }

  /** For anything else («Chi ci va»: someone's profile). */
  ask(): void {
    this.show(null);
  }

  /** Closed without leaving for Google: nothing to say on a later login. */
  openChanged(open: boolean): void {
    this.open.set(open);
    if (!open) pendingNight.drop();
  }

  private show(text: string | null): void {
    this.text.set(text);
    this.open.set(true);
  }
}

/**
 * Back from signing in for a row's Ci vado or Mi piace: done now, without sliding it again, and a
 * toast says so. Asked first whether it's so already (said on another device): the toggle would
 * otherwise take it back. Call it in a page's constructor; in the browser only. Still signed out here
 * (Back from Google), or the page left with the dialog open, the sign-in was given up: dropped.
 */
export function resumePendingNight(): void {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
  inject(DestroyRef).onDestroy(() => pendingNight.drop());
  if (!inject(AuthService).isAuthenticated()) {
    pendingNight.drop();
    return;
  }
  const events = inject(EventsService);
  const engagement = inject(EventEngagementService);
  const toasts = inject(ToastService);
  const night = pendingNight.take();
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
