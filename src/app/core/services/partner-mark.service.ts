import { Service, computed, inject, signal } from '@angular/core';
import { Subject, Subscription, finalize } from 'rxjs';
import { AuthService } from './auth.service';
import { EventsService } from './events.service';

/** "Cerco partner" turned on or off, or back as it was because the backend refused it (`undone`). */
export interface PartnerMarkChange {
  eventId: string;
  on: boolean;
  undone?: boolean;
}

/** "Cerco un partner di ballo" on each night, by viewer: one state for all its marks, wherever they are on
 * the page (in Serate on a desktop, the panel's and its row's). Read through injectPartnerMark. */
@Service()
export class PartnerMarkService {
  private readonly events = inject(EventsService);
  private readonly currentUser = inject(AuthService).currentUser;
  private readonly userId = computed(() => this.currentUser()?.userId);

  /** By viewer and night: a night picked again shows it at once, asked again behind it. */
  private readonly known = signal<ReadonlyMap<string, boolean>>(new Map());
  private readonly saving = signal<ReadonlySet<string>>(new Set());
  /** The questions on their way, one a night. */
  private readonly asking = new Map<string, Subscription>();

  private readonly changesSubject = new Subject<PartnerMarkChange>();
  readonly changes = this.changesSubject.asObservable();

  isOn(eventId: string): boolean {
    return this.known().get(this.key(eventId)) ?? false;
  }

  /** A change on its way to the backend. */
  isSaving(eventId: string): boolean {
    return this.saving().has(this.key(eventId));
  }

  /** Asks the backend. Not while a change is being saved: the answer could be from before it, and undo it. */
  ask(eventId: string): void {
    const key = this.key(eventId);
    if (this.asking.has(key) || this.saving().has(key)) return;
    const request = this.events
      .getMyAttendance(eventId)
      .pipe(finalize(() => this.asking.delete(key)))
      .subscribe({ next: ({ lookingForPartner }) => this.set(key, lookingForPartner), error: () => undefined });
    if (!request.closed) this.asking.set(key, request);
  }

  /** No longer going: it went with Ci vado, and isn't there if they say that again. */
  forget(eventId: string): void {
    const key = this.key(eventId);
    this.asking.get(key)?.unsubscribe();
    if (!this.known().has(key)) return;
    this.known.update((known) => new Map([...known].filter(([other]) => other !== key)));
  }

  /** Flips it at once, saves it, and flips it back if that fails. A second tap waits for the first.
   * What came of it is told only while it still matters: not to someone else signed in meanwhile, nor
   * once it's forgotten (Ci vado taken back). */
  toggle(eventId: string, onSaved?: () => void, onRefused?: (error: unknown) => void): void {
    const key = this.key(eventId);
    if (this.saving().has(key)) return;
    const on = !this.isOn(eventId);
    // An answer that left before this would undo it.
    this.asking.get(key)?.unsubscribe();
    this.set(key, on);
    this.changesSubject.next({ eventId, on });
    this.setSaving(key, true);
    const stillTheirs = () => key === this.key(eventId);
    this.events.addAttendance(eventId, on).subscribe({
      complete: () => {
        this.setSaving(key, false);
        if (stillTheirs() && this.known().has(key)) onSaved?.();
      },
      error: (error: unknown) => {
        this.setSaving(key, false);
        // Forgotten meanwhile (Ci vado taken back): nothing to put back.
        if (!this.known().has(key)) return;
        this.set(key, !on);
        this.changesSubject.next({ eventId, on: !on, undone: true });
        if (stillTheirs()) onRefused?.(error);
      },
    });
  }

  private set(key: string, on: boolean): void {
    this.known.update((known) => new Map(known).set(key, on));
  }

  private setSaving(key: string, saving: boolean): void {
    this.saving.update((keys) => {
      const next = new Set(keys);
      if (saving) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  private key(eventId: string): string {
    return `${this.userId()}:${eventId}`;
  }
}
