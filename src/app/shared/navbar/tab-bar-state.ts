import { Service, signal } from '@angular/core';

/**
 * Whether the phones' bottom bar (Navbar) steps aside for a while: the map hides it while a night or a
 * place is open on it, so the open card has the screen's bottom to itself (canvas "Menu rivisto",
 * "serata aperta, la barra si nasconde"). Whoever hides it shows it again on the way out.
 */
@Service()
export class TabBarState {
  readonly hidden = signal(false);
}
