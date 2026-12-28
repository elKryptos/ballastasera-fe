import { inject } from '@angular/core';
import { Router } from '@angular/router';

/** Goes with the navigation that ends a Google login (Oauth2Callback), as its info: the state would stay
 * in the history, and a reload or Back would pass for another login. */
export const SIGNED_IN_LANDING = { signedIn: true };

/** Whether this page is where a login has just landed, rather than opened later: only then does a form
 * send what it was asked to before the sign-in. Call it in the page's constructor or a field initializer.
 * The login lands from outside NavLayout, so its pages are created with it, the navigation already over:
 * hence the last one too. */
export function landedFromSignIn(): boolean {
  const router = inject(Router);
  const navigation = router.currentNavigation() ?? router.lastSuccessfulNavigation();
  return navigation?.extras.info === SIGNED_IN_LANDING;
}
