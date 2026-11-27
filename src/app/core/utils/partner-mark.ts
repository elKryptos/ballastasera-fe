import { Signal, effect, inject, signal, untracked } from '@angular/core';
import { EventsService } from '../services/events.service';

export interface PartnerMark {
  /** "Cerco qualcuno con cui ballare" is on, for this night. */
  readonly on: Signal<boolean>;
  /** A change on its way to the backend: a second tap waits for it. */
  readonly saving: Signal<boolean>;
  /** Flips it at once, saves it, and flips it back if that fails. */
  toggle(): void;
}

/**
 * "Cerco qualcuno con cui ballare" on one night (social): asked once the viewer is going, dropped when
 * they no longer are, saved with "Ci vado" (POST /events/{id}/attendance). The night's page and the
 * Serate tab's chips after "Ci vado". Call from an injection context.
 */
export function injectPartnerMark(eventId: Signal<string>, going: Signal<boolean>): PartnerMark {
  const events = inject(EventsService);
  const on = signal(false);
  const saving = signal(false);

  effect(() => {
    const id = eventId();
    if (!going()) {
      on.set(false);
      return;
    }
    untracked(() =>
      events.getMyAttendance(id).subscribe({
        next: (attendance) => on.set(attendance.lookingForPartner),
        error: () => undefined,
      }),
    );
  });

  return {
    on: on.asReadonly(),
    saving: saving.asReadonly(),
    toggle: () => {
      if (saving()) return;
      const value = !on();
      on.set(value);
      saving.set(true);
      events.addAttendance(eventId(), value).subscribe({
        complete: () => saving.set(false),
        error: () => {
          saving.set(false);
          on.set(!value);
        },
      });
    },
  };
}
