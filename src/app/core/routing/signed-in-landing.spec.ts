import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { SIGNED_IN_LANDING, landedFromSignIn } from './signed-in-landing';

/** What each form opened said, in order. */
let landed: boolean[];

@Component({ selector: 'app-form', template: '' })
class Form {
  constructor() {
    landed.push(landedFromSignIn());
  }
}

@Component({ selector: 'app-blank', template: '' })
class Blank {}

/** The app's root, and NavLayout: the callback is outside it, the forms inside. */
@Component({ selector: 'app-outlet', imports: [RouterOutlet], template: '<router-outlet />' })
class Outlet {}

describe('landedFromSignIn', () => {
  const start = async () => {
    landed = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'callback', component: Blank },
          { path: '', component: Outlet, children: [{ path: 'form', component: Form }, { path: 'other', component: Blank }] },
        ]),
      ],
    });
    const fixture = TestBed.createComponent(Outlet);
    const router = TestBed.inject(Router);
    return async (url: string, info?: typeof SIGNED_IN_LANDING) => {
      await router.navigateByUrl(url, { info });
      await fixture.whenStable();
    };
  };

  it('is so on the page a login lands on, and no more once opened again', async () => {
    const go = await start();
    await go('/callback');
    await go('/form', SIGNED_IN_LANDING);
    await go('/other');
    await go('/form');
    expect(landed).toEqual([true, false]);
  });

  it('is not so again on Back to that page', async () => {
    const go = await start();
    TestBed.inject(Router).setUpLocationChangeListener();
    await go('/callback');
    await go('/form', SIGNED_IN_LANDING);
    await go('/other');
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(landed).toEqual([true, false]));
  });

  it('is not so on a form opened after a login that landed elsewhere', async () => {
    const go = await start();
    await go('/callback');
    await go('/other', SIGNED_IN_LANDING);
    await go('/form');
    expect(landed).toEqual([false]);
  });
});
