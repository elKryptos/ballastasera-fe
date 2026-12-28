import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { EventEngagementService } from '../../core/services/event-engagement.service';
import { EventsService } from '../../core/services/events.service';
import { ToastService } from '../../core/services/toast.service';
import { NightSignIn, pendingNight, resumePendingNight } from './pending-night';

describe('pending night', () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.useRealTimers();
  });

  it('gives back the night remembered, once', () => {
    pendingNight.keep({ kind: 'going', eventId: 'e1', title: 'Vibra Latina' });
    expect(pendingNight.take()).toEqual({ kind: 'going', eventId: 'e1', title: 'Vibra Latina' });
    expect(pendingNight.take()).toBeNull();
  });

  it('drops it once it is too old to be what the visitor signed in for', () => {
    vi.useFakeTimers();
    pendingNight.keep({ kind: 'like', eventId: 'e1', title: 'Vibra Latina' });
    vi.advanceTimersByTime(16 * 60 * 1000);
    expect(pendingNight.take()).toBeNull();
  });

  it('ignores anything that is not one', () => {
    sessionStorage.setItem('ballastasera.pending-night', '{"kind":"delete","eventId":"e1","at":0}');
    expect(pendingNight.take()).toBeNull();
    sessionStorage.setItem('ballastasera.pending-night', 'not json');
    expect(pendingNight.take()).toBeNull();
  });
});

describe('NightSignIn', () => {
  const night = { kind: 'going', eventId: 'e1', title: 'Vibra Latina' } as const;

  it('says which night it is for and keeps it, until the dialog is closed', () => {
    const signIn = new NightSignIn();
    signIn.askFor(night);
    expect(signIn.open()).toBe(true);
    expect(signIn.text()).toContain('«Vibra Latina»');

    signIn.openChanged(false);
    expect(signIn.open()).toBe(false);
    expect(pendingNight.take()).toBeNull();
  });

  it('keeps nothing, with the usual words, when it is not for a night', () => {
    const signIn = new NightSignIn();
    signIn.ask();
    expect(signIn.open()).toBe(true);
    expect(signIn.text()).toBeNull();
    expect(pendingNight.take()).toBeNull();
  });
});

describe('resumePendingNight', () => {
  const toggleGoing = vi.fn(() => true);
  const tapCiVado = () => pendingNight.keep({ kind: 'going', eventId: 'e1', title: 'Vibra Latina' });

  @Component({ selector: 'app-page', template: '' })
  class Page {
    constructor() {
      resumePendingNight();
    }
  }

  const openPage = (signedIn: boolean) => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isAuthenticated: () => signedIn } },
        { provide: EventsService, useValue: { isGoing: () => of(false) } },
        { provide: EventEngagementService, useValue: { toggleGoing } },
        { provide: ToastService, useValue: { show: () => undefined } },
      ],
    });
    return TestBed.createComponent(Page);
  };

  beforeEach(() => {
    toggleGoing.mockClear();
    sessionStorage.clear();
  });

  it('says the Ci vado the visitor signed in for', () => {
    tapCiVado();
    openPage(true);
    expect(toggleGoing).toHaveBeenCalledExactlyOnceWith('e1');
  });

  it('drops it back on the page without having signed in', () => {
    tapCiVado();
    openPage(false);
    expect(pendingNight.take()).toBeNull();
  });

  it('drops it when the page is left with the sign-in open', () => {
    const page = openPage(false);
    tapCiVado();
    page.destroy();
    expect(pendingNight.take()).toBeNull();
  });
});
