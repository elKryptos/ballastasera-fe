import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { FEATURE_FLAGS } from '../../core/config/feature-flags';
import { HOME_URL } from '../../core/routing/home-url';
import { SIGNED_IN_LANDING } from '../../core/routing/signed-in-landing';
import { pendingNight } from '../serate/pending-night';

/**
 * Landing spot for the backend's post Google redirect (see
 * OAuth2LoginSuccessHandler, which appends `?token=<jwt>`). Stores the token,
 * refreshes the session, then sends first time visitors to the welcome page
 * and everyone else straight to the Serate tab (HOME_URL).
 * It leaves no trace in the history (replaceUrl): Back would come through here again, token and all.
 */
@Component({
  selector: 'app-oauth2-callback',
  templateUrl: './oauth2-callback.html',
  styleUrl: './oauth2-callback.css',
})
export class Oauth2Callback implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly featureFlags = inject(FeatureFlagService);

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');

    if (!token) {
      // Google cancelled or refused: the Ci vado it was for is given up too.
      pendingNight.drop();
      this.router.navigateByUrl('/', { replaceUrl: true });
      return;
    }

    this.auth.setToken(token);
    this.auth.restoreSession().subscribe({
      complete: () => this.router.navigateByUrl(this.postLoginUrl(), { replaceUrl: true, info: SIGNED_IN_LANDING }),
    });
  }

  private postLoginUrl(): string {
    // Asked to sign in on the way somewhere (say, claiming a page): back there,
    // even on a first login. Read either way, so it doesn't outlive this login.
    const returnUrl = this.auth.takeReturnUrl();
    if (returnUrl && this.auth.currentUser()) return returnUrl;

    if (!this.featureFlags.isEnabled(FEATURE_FLAGS.welcomePage)) {
      return '/';
    }

    // The backend bumps loginCount on every Google login before redirecting
    // here (see CustomOidcUserService), so the first login already reads 1.
    const user = this.auth.currentUser();
    if (!user) return '/';  // /me failed: nothing to personalise
    return user.loginCount <= 3 ? '/benvenuto' : HOME_URL;
  }
}
