import { Service, WritableSignal, computed, inject, linkedSignal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { AuthService } from './auth.service';
import { CityEventsService } from './city-events.service';
import { EventsService } from './events.service';
import { MyNightsKind, UserActivityService } from './user-activity.service';

/** +1/-1 on a count the caller keeps itself (a page's own copy of the night). The city's cached
 * nights, which every list reads, this service moves itself. */
export type CountChange = (delta: 1 | -1) => void;

/** A Ci vado or Mi piace said, taken back, or undone because the backend refused it. */
export interface EngagementChange {
  eventId: string;
  field: 'goingCount' | 'likesCount';
  delta: 1 | -1;
  /** Back as it was, the backend having refused it: nobody just said it. */
  undone?: boolean;
}

/**
 * Parteciperò / Mi piace state, keyed by event id. Toggles are optimistic:
 * flipped immediately, then reconciled against the backend and rolled back
 * if the request fails.
 */
@Service()
export class EventEngagementService {
  private readonly eventsService = inject(EventsService);
  private readonly userActivityService = inject(UserActivityService);
  private readonly authService = inject(AuthService);
  private readonly cityEvents = inject(CityEventsService);

  private readonly userId = computed(() => this.authService.currentUser()?.userId ?? null);
  /** Both belong to whoever is signed in: empty again as soon as they sign out, or the lists would go on
   * showing their hearts and ✓ (logout doesn't reload the page). */
  private readonly goingEventIds = this.perUser<ReadonlySet<string>>(() => new Set());
  private readonly likedEventIds = this.perUser<ReadonlySet<string>>(() => new Set());

  /** Ids with a request still in flight, per state signal — a second tap on
   * the same button is ignored until it settles, or add/remove could reach
   * the server out of order and leave the button out of sync with the backend. */
  private readonly pendingToggles = new Map<WritableSignal<ReadonlySet<string>>, Set<string>>();

  private readonly changesSubject = new Subject<EngagementChange>();
  /** Every change, whatever page it's made on: for a page that lives on off screen with its own copy of
   * the nights (the map). */
  readonly changes = this.changesSubject.asObservable();

  /** Whether syncAllLikes() already loaded this user's likes. */
  private readonly likesSynced = this.perUser(() => false);
  /** Whether syncAllGoing() already loaded this user's nights. */
  private readonly goingSynced = this.perUser(() => false);

  isGoing(eventId: string): boolean {
    return this.goingEventIds().has(eventId);
  }

  isLiked(eventId: string): boolean {
    return this.likedEventIds().has(eventId);
  }

  /** Local state only ever flips on toggle, so without this a user who's
   * already attending/liking sees the button uncoloured — and their first
   * click would fire "add" again instead of "remove". Signed out, it clears
   * the event's state instead, so a previous session's doesn't linger. */
  sync(eventId: string): void {
    this.syncOne(eventId, this.likedEventIds, (id) => this.eventsService.isFavorite(id));
    this.syncOne(eventId, this.goingEventIds, (id) => this.eventsService.isGoing(id));
  }

  /** Every like of the signed-in user in one request, for pages showing many
   * hearts at once (/lista), where sync() per card would be a request each.
   * Once per user per visit: from then on the toggles keep it current. */
  syncAllLikes(): void {
    if (!this.userId() || this.likesSynced()) return;
    this.likesSynced.set(true);
    const stillTheirs = this.sameUser();

    this.userActivityService.getMyFavoritesIds().subscribe({
      next: (eventsIds) => {
        if (stillTheirs()) this.likedEventIds.update((ids) => new Set([...ids, ...eventsIds]));
      },
      error: (err) => {
        if (stillTheirs()) this.likesSynced.set(false);
        console.error('Failed to load liked events', err);
      },
    });
  }

  /** Every upcoming night the signed-in user goes to, for the list's ✓ buttons: as syncAllLikes,
   * once per user per visit. */
  syncAllGoing(): void {
    if (!this.userId() || this.goingSynced()) return;
    this.goingSynced.set(true);
    const stillTheirs = this.sameUser();

    this.userActivityService.getMyUpcomingGoingIds().subscribe({
      next: (eventIds) => {
        if (stillTheirs()) this.goingEventIds.update((ids) => new Set([...ids, ...eventIds]));
      },
      error: (err) => {
        if (stillTheirs()) this.goingSynced.set(false);
        console.error('Failed to load the nights one goes to', err);
      },
    });
  }

  /** Events the backend just listed as going/liked ("Le tue serate"), so a
   * tap there removes them: the toggles pick add or remove from this state. */
  markActive(kind: MyNightsKind, eventIds: string[]): void {
    const idsSignal = kind === 'going' ? this.goingEventIds : this.likedEventIds;
    idsSignal.update((ids) => new Set([...ids, ...eventIds]));
  }

  /** Returns false, without doing anything, when signed out — the caller
   * opens the login dialog, since the action requires a session server-side. */
  toggleGoing(eventId: string, onCountChange?: CountChange, onSaved?: () => void): boolean {
    return this.toggleOptimistic(
      this.goingEventIds,
      'goingCount',
      eventId,
      (id) => this.eventsService.addAttendance(id),
      (id) => this.eventsService.removeAttendance(id),
      onCountChange,
      onSaved,
    );
  }

  /** Same contract as toggleGoing. */
  toggleLike(eventId: string, onCountChange?: CountChange): boolean {
    return this.toggleOptimistic(
      this.likedEventIds,
      'likesCount',
      eventId,
      (id) => this.eventsService.addFavorite(id),
      (id) => this.eventsService.removeFavorite(id),
      onCountChange,
    );
  }

  private syncOne(
    eventId: string,
    idsSignal: WritableSignal<ReadonlySet<string>>,
    fetchActive: (id: string) => Observable<boolean>,
  ): void {
    if (!this.authService.isAuthenticated()) {
      this.setMembership(idsSignal, eventId, false);
      return;
    }

    const stillTheirs = this.sameUser();
    fetchActive(eventId).subscribe({
      next: (active) => {
        if (stillTheirs()) this.setMembership(idsSignal, eventId, active);
      },
      error: (err) => console.error('Failed to sync toggle state for event', eventId, err),
    });
  }

  private toggleOptimistic(
    idsSignal: WritableSignal<ReadonlySet<string>>,
    field: EngagementChange['field'],
    id: string,
    add: (id: string) => Observable<void>,
    remove: (id: string) => Observable<void>,
    onCountChange?: CountChange,
    /** Once the backend has said yes. */
    onSaved?: () => void,
  ): boolean {
    if (!this.authService.isAuthenticated()) return false;

    const pending = this.pendingToggles.get(idsSignal) ?? new Set<string>();
    if (pending.has(id)) return true;
    this.pendingToggles.set(idsSignal, pending);

    const wasActive = idsSignal().has(id);
    // The count moves with the state, in the city's cached nights (every list), the map's and the caller's own.
    const count = (delta: 1 | -1, undone?: boolean) => {
      this.cityEvents.adjustCount(id, field, delta);
      this.changesSubject.next({ eventId: id, field, delta, undone });
      onCountChange?.(delta);
    };
    this.setMembership(idsSignal, id, !wasActive);
    count(wasActive ? -1 : 1);
    pending.add(id);

    const stillTheirs = this.sameUser();
    const request = wasActive ? remove(id) : add(id);
    request.subscribe({
      complete: () => {
        pending.delete(id);
        onSaved?.();
      },
      error: () => {
        pending.delete(id);
        // Restore the exact previous state rather than flipping again.
        if (stillTheirs()) this.setMembership(idsSignal, id, wasActive);
        count(wasActive ? 1 : -1, true);
      },
    });
    return true;
  }

  /** State that starts over with each user. */
  private perUser<T>(initial: () => T): WritableSignal<T> {
    return linkedSignal({ source: () => this.userId(), computation: initial });
  }

  /** Asked when an answer comes in: whether whoever was signed in now still is. */
  private sameUser(): () => boolean {
    const userId = this.userId();
    return () => this.userId() === userId;
  }

  private setMembership(idsSignal: WritableSignal<ReadonlySet<string>>, id: string, active: boolean): void {
    idsSignal.update((ids) => {
      const next = new Set(ids);
      if (active) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}
