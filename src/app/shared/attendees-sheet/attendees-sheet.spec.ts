import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { reopenAttendees } from './attendees-sheet';

describe('reopenAttendees', () => {
  const nights = signal<string[]>([]);
  let opened: string[];

  const watch = () =>
    TestBed.runInInjectionContext(() =>
      reopenAttendees((id) => nights().find((night) => night === id), (night) => opened.push(night)),
    );

  beforeEach(() => {
    nights.set([]);
    opened = [];
  });
  afterEach(() => history.replaceState(null, ''));

  it('opens it again, once, when the night it was open for is here', () => {
    history.replaceState({ attendeesOf: 'e2' }, '');
    watch();
    TestBed.tick();
    expect(opened).toEqual([]);

    nights.set(['e1', 'e2']);
    TestBed.tick();
    expect(opened).toEqual(['e2']);

    nights.set(['e2', 'e3']);
    TestBed.tick();
    expect(opened).toEqual(['e2']);
  });

  it('leaves it closed on an entry that had it closed', () => {
    history.replaceState({ navigationId: 1 }, '');
    watch();
    nights.set(['e2']);
    TestBed.tick();
    expect(opened).toEqual([]);
  });
});
