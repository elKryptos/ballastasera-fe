import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { EnvironmentProviders, PLATFORM_ID, inject, provideAppInitializer } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';

/** How long a restored position waits for the page to grow tall enough (a list's nights still loading). */
const RESTORE_WAIT_MS = 2500;

/**
 * Where the window is after a navigation. A new page opens at its top: the scroll of the page left
 * behind never carries over. Back (or forward) to a page already seen, the scroll it was left at:
 * from a night's page back to /lista or /serate, the list where it was. Only the query or the
 * fragment changing (a page's own tab or filter in the URL) leaves the scroll alone.
 *
 * Not the router's withInMemoryScrolling: it restores straight after NavigationEnd, while a list's
 * nights may still be on their way, so the page isn't yet tall enough to scroll to where it was. Here
 * the position waits for the page to grow, up to RESTORE_WAIT_MS, and gives up as soon as the visitor
 * scrolls or taps themself.
 */
export function provideScrollMemory(): EnvironmentProviders {
  return provideAppInitializer(() => {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const router = inject(Router);
    const window = inject(DOCUMENT).defaultView!;
    // The browser's own restoring would run before the page is there, and fight this.
    window.history.scrollRestoration = 'manual';

    /** Each history entry's scroll, by the id of the last navigation that landed on it: the one the
     * router keeps in the entry's history state, and gives back as restoredState on returning. */
    const positions = new Map<number, number>();
    let lastId = 0;
    let lastPath: string | null = null;
    let restoreId = 0;
    let cancelRestore: (() => void) | null = null;

    router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        cancelRestore?.();
        positions.set(lastId, window.scrollY);
        restoreId = event.restoredState?.navigationId ?? 0;
      } else if (event instanceof NavigationEnd) {
        // Back to an entry too, under this navigation's id: the router writes it into the entry's
        // history state on the way back, so it's the one the next return to it will bring.
        lastId = event.id;
        const path = pathOf(event.urlAfterRedirects);
        const samePage = path === lastPath;
        lastPath = path;
        const saved = restoreId ? positions.get(restoreId) : undefined;
        if (saved !== undefined) cancelRestore = restore(window, saved);
        else if (!samePage) window.scrollTo(0, 0);
      }
    });
  });
}

/** Scrolls to `top` as soon as the page is tall enough; the returned function stops waiting. */
function restore(window: Window, top: number): () => void {
  const root = window.document.documentElement;
  const started = performance.now();
  let frame = 0;
  const stop = () => {
    window.cancelAnimationFrame(frame);
    for (const type of STOP_ON) window.removeEventListener(type, stop);
  };
  const attempt = () => {
    const reachable = root.scrollHeight - window.innerHeight >= top;
    window.scrollTo(0, top);
    if (reachable || performance.now() - started > RESTORE_WAIT_MS) stop();
    else frame = window.requestAnimationFrame(attempt);
  };
  for (const type of STOP_ON) window.addEventListener(type, stop, { passive: true });
  attempt();
  return stop;
}

/** The visitor taking over the scroll: no more waiting to restore it. */
const STOP_ON = ['wheel', 'touchstart', 'keydown'] as const;

function pathOf(url: string): string {
  return url.split(/[?#]/)[0];
}
