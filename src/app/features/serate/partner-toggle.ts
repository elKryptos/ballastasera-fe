import { Signal, inject, signal } from '@angular/core';
import { RATE_LIMITED } from '../../core/interceptors/rate-limit.interceptor';
import { ToastService } from '../../core/services/toast.service';
import { apiErrorCode } from '../../core/utils/api-errors';
import { PartnerMark } from '../../core/utils/partner-mark';

/** «Cerco partner»'s button in the open night (NightCard; canvas, «Serate · Cerco qualcuno, spiegato»): on
 * through the confirmation (PartnerConfirm), every time; off at once. The button changes at the tap, but the
 * toast waits for the backend: it says it's done, or that it wasn't. Call from an injection context. */
export function injectPartnerToggle(partner: Signal<PartnerMark>) {
  const toasts = inject(ToastService);
  const confirmOpen = signal(false);
  const confirmMade = signal(false);
  const toggle = (saved: string, refused: string) =>
    partner().toggle(
      () => toasts.show(saved),
      (error) => {
        // The interceptor has already said it for a rate limit.
        if (apiErrorCode(error) !== RATE_LIMITED) toasts.show(refused);
      },
    );
  return {
    confirmOpen,
    /** The confirmation has been wanted once: made then, and kept (its closing slide needs it there). */
    confirmMade: confirmMade.asReadonly(),
    press(): void {
      if (!partner().on()) {
        confirmMade.set(true);
        confirmOpen.set(true);
        return;
      }
      toggle('Non cerchi più un partner di ballo.', 'Non siamo riusciti a spegnere «Cerco partner». Riprova tra poco.');
    },
    /** Confirmed; false if it was on already. */
    turnOn(): boolean {
      if (partner().on()) return false;
      toggle(
        'Cerchi un partner di ballo: ti trova chi va da solo.',
        'Non siamo riusciti ad accendere «Cerco partner». Riprova tra poco.',
      );
      return true;
    },
  };
}
