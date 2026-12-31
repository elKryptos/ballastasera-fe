import { Signal, computed, effect, inject, untracked } from '@angular/core';
import { PartnerMarkService } from '../services/partner-mark.service';

export interface PartnerMark {
  /** "Cerco un partner di ballo" is on, for this night. */
  readonly on: Signal<boolean>;
  /** A change on its way to the backend: a second tap waits for it. */
  readonly saving: Signal<boolean>;
  /** Flips it at once, saves it, and flips it back if that fails; then says which of the two it was. */
  toggle(onSaved?: () => void, onRefused?: (error: unknown) => void): void;
}

/**
 * "Cerco un partner di ballo" on one night (social): asked once the viewer is going, dropped when
 * they no longer are, saved with "Ci vado" (POST /events/{id}/attendance). The night's page and the
 * Serate tab's open night after "Ci vado". Its state is PartnerMarkService's, the same for every mark of the
 * night. Call from an injection context.
 */
export function injectPartnerMark(eventId: Signal<string>, going: Signal<boolean>): PartnerMark {
  const marks = inject(PartnerMarkService);

  effect(() => {
    const id = eventId();
    const isGoing = going();
    untracked(() => (isGoing ? marks.ask(id) : marks.forget(id)));
  });

  return {
    on: computed(() => going() && marks.isOn(eventId())),
    saving: computed(() => marks.isSaving(eventId())),
    toggle: (onSaved, onRefused) => marks.toggle(eventId(), onSaved, onRefused),
  };
}
