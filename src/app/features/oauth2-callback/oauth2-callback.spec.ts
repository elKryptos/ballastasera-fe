import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { FeatureFlagService } from '../../core/services/feature-flag.service';
import { pendingNight } from '../serate/pending-night';
import { SIGNED_IN_LANDING } from '../../core/routing/signed-in-landing';
import { Oauth2Callback } from './oauth2-callback';

describe('Oauth2Callback', () => {
  let user: { loginCount: number } | null;
  let returnUrl: string | null;
  let taken: number;

  /** Lands with ?token= (or what's given) and says where the login went on to. */
  const landing = async (params: Record<string, string> = { token: 'jwt' }): Promise<string> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(params) } } },
        { provide: FeatureFlagService, useValue: { isEnabled: () => true } },
        {
          provide: AuthService,
          useValue: {
            setToken: () => {},
            restoreSession: () => of(user),
            currentUser: () => user,
            takeReturnUrl: () => (taken++, returnUrl),
          },
        },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Oauth2Callback);
    await fixture.whenStable();
    // Out of the history: Back mustn't come through the callback again.
    expect(navigate.mock.calls[0][1]).toMatchObject({ replaceUrl: true });
    return navigate.mock.calls[0][0] as string;
  };

  beforeEach(() => {
    user = { loginCount: 5 };
    returnUrl = null;
    taken = 0;
  });

  it('goes back to where the login was asked for, even on a first login', async () => {
    user = { loginCount: 1 };
    returnUrl = '/diventa-organizzatore/chi-sei?rivendica=salsa-loca';
    expect(await landing()).toBe('/diventa-organizzatore/chi-sei?rivendica=salsa-loca');
  });

  it('lands on the usual page without one', async () => {
    expect(await landing()).toBe('/serate');
    // Read anyway, so a returnUrl left behind can't steer a later login.
    expect(taken).toBe(1);
  });

  it('welcomes a first login without one', async () => {
    user = { loginCount: 1 };
    expect(await landing()).toBe('/benvenuto');
  });

  it('tells the page it lands on that it comes from the sign-in', async () => {
    const url = await landing();
    expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledWith(url, { replaceUrl: true, info: SIGNED_IN_LANDING });
  });

  it('forgets the Ci vado it was for when Google is cancelled', async () => {
    pendingNight.keep({ kind: 'going', eventId: 'e1', title: 'Vibra Latina' });
    expect(await landing({ error: 'access_denied' })).toBe('/');
    expect(pendingNight.take()).toBeNull();
  });

  it('does not follow it when the session could not be confirmed', async () => {
    user = null;
    returnUrl = '/diventa-organizzatore/chi-sei?rivendica=salsa-loca';
    expect(await landing()).toBe('/');
  });
});
