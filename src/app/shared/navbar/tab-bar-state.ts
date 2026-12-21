import { Service, signal } from '@angular/core';

/**
 * Whether the phones' bottom bar (Navbar) steps aside for a while. The map hides it while a night or a
 * place is open on it, so the open card has the screen's bottom to itself (canvas "Menu rivisto",
 * "serata aperta, la barra si nasconde"): then it's inert too. Serate moves it out of the way while the
 * list is scrolled down (Serate v2, phase 5), each on its own signal so they never undo each other; a
 * keyboard reaching it then brings it back. Whoever hides it shows it again on the way out.
 */
@Service()
export class TabBarState {
  readonly hidden = signal(false);
  readonly away = signal(false);
}
