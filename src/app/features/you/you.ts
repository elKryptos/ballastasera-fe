import { Component, signal } from '@angular/core';
import { AuthModal } from '../../shared/auth-modal/auth-modal';
import { SidebarPushDirective } from '../../shared/directives/sidebar-push.directive';
import { NavMenu } from '../../shared/navbar/nav-menu/nav-menu';

/**
 * The Tu tab (/tu, canvas "Menu rivisto", proposta B): on phones, the rest of the menu the bottom bar
 * leaves out — the profile, the shortcuts, Organizza or Gestione, the theme and the language. It's
 * the desktop rail's menu (NavMenu), laid out as a page. Signed out too, with "Accedi" for the profile.
 */
@Component({
  selector: 'app-you',
  imports: [AuthModal, NavMenu, SidebarPushDirective],
  template: `
    <app-auth-modal [(open)]="authOpen" />
    <main appSidebarPush class="pt-(--header-h) md:pt-0">
      <div
        class="mx-auto flex min-h-[calc(var(--page-h)-var(--header-h))] max-w-xl flex-col gap-3.5 px-4 pt-4 pb-6 md:min-h-dvh md:pt-8">
        <h1 class="sr-only">Tu</h1>
        <app-nav-menu variant="page" (signIn)="authOpen.set(true)" />
      </div>
    </main>
  `,
  host: { class: 'block min-h-dvh bg-ground text-(--ev-text)' },
})
export class You {
  protected readonly authOpen = signal(false);
}
