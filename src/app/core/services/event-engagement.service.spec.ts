import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Subject, of } from 'rxjs';
import { AuthService } from './auth.service';
import { CityEventsService } from './city-events.service';
import { EngagementChange, EventEngagementService } from './event-engagement.service';
import { EventsService } from './events.service';
import { UserActivityService } from './user-activity.service';

describe('EventEngagementService', () => {
  let service: EventEngagementService;
  let request: Subject<void>;
  let signedIn: boolean;
  const user = signal<{ userId: string } | null>(null);
  let likes: Subject<string[]>;
  let cityCounts: string[];

  beforeEach(() => {
    signedIn = true;
    user.set(null);
    likes = new Subject();
    cityCounts = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isAuthenticated: () => signedIn, currentUser: user } },
        {
          provide: UserActivityService,
          useValue: { getMyFavoritesIds: () => likes, getMyUpcomingGoingIds: () => of(['e1']) },
        },
        {
          provide: CityEventsService,
          useValue: { adjustCount: (id: string, field: string, delta: number) => cityCounts.push(`${id} ${field} ${delta}`) },
        },
        {
          provide: EventsService,
          useValue: {
            addAttendance: () => (request = new Subject<void>()),
            removeAttendance: () => (request = new Subject<void>()),
          },
        },
      ],
    });
    service = TestBed.inject(EventEngagementService);
  });

  it("is going at once, the lists' count with it, and says when the backend has saved it", () => {
    const counts: number[] = [];
    let saved = 0;
    expect(service.toggleGoing('e1', (delta) => counts.push(delta), () => saved++)).toBe(true);
    expect(service.isGoing('e1')).toBe(true);
    expect(saved).toBe(0);

    request.complete();
    expect(saved).toBe(1);
    expect(counts).toEqual([1]);
    expect(cityCounts).toEqual(['e1 goingCount 1']);
  });

  it("goes back, counts included (the lists' too), if the backend says no, and says nothing saved", () => {
    const counts: number[] = [];
    let saved = 0;
    service.toggleGoing('e1', (delta) => counts.push(delta), () => saved++);
    request.error(new Error('no'));
    expect(service.isGoing('e1')).toBe(false);
    expect(counts).toEqual([1, -1]);
    expect(cityCounts).toEqual(['e1 goingCount 1', 'e1 goingCount -1']);
    expect(saved).toBe(0);
  });

  it('tells every change, and its undoing, to a page with its own copy of the nights (the map)', () => {
    const changes: EngagementChange[] = [];
    service.changes.subscribe((change) => changes.push(change));
    service.toggleGoing('e1');
    request.error(new Error('no'));
    expect(changes).toEqual([
      { eventId: 'e1', field: 'goingCount', delta: 1 },
      { eventId: 'e1', field: 'goingCount', delta: -1, undone: true },
    ]);
  });

  it("forgets a user's hearts and nights once they sign out, and loads them again next time", () => {
    user.set({ userId: 'u1' });
    service.syncAllGoing();
    expect(service.isGoing('e1')).toBe(true);

    user.set(null);
    expect(service.isGoing('e1')).toBe(false);

    user.set({ userId: 'u1' });
    service.syncAllGoing();
    expect(service.isGoing('e1')).toBe(true);
  });

  it('drops an answer that comes in after they signed out', () => {
    user.set({ userId: 'u1' });
    service.syncAllLikes();
    user.set(null);
    likes.next(['e2']);
    expect(service.isLiked('e2')).toBe(false);
  });

  it('does nothing signed out: the caller asks to sign in', () => {
    signedIn = false;
    expect(service.toggleGoing('e1')).toBe(false);
    expect(service.isGoing('e1')).toBe(false);
  });
});
