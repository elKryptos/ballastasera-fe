import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AuthService } from './auth.service';
import { EventEngagementService } from './event-engagement.service';
import { EventsService } from './events.service';
import { UserActivityService } from './user-activity.service';

describe('EventEngagementService', () => {
  let service: EventEngagementService;
  let request: Subject<void>;
  let signedIn: boolean;

  beforeEach(() => {
    signedIn = true;
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isAuthenticated: () => signedIn, currentUser: () => null } },
        { provide: UserActivityService, useValue: {} },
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

  it('is going at once, and says when the backend has saved it', () => {
    const counts: number[] = [];
    let saved = 0;
    expect(service.toggleGoing('e1', (delta) => counts.push(delta), () => saved++)).toBe(true);
    expect(service.isGoing('e1')).toBe(true);
    expect(saved).toBe(0);

    request.complete();
    expect(saved).toBe(1);
    expect(counts).toEqual([1]);
  });

  it('goes back, count included, if the backend says no, and says nothing saved', () => {
    const counts: number[] = [];
    let saved = 0;
    service.toggleGoing('e1', (delta) => counts.push(delta), () => saved++);
    request.error(new Error('no'));
    expect(service.isGoing('e1')).toBe(false);
    expect(counts).toEqual([1, -1]);
    expect(saved).toBe(0);
  });

  it('does nothing signed out: the caller asks to sign in', () => {
    signedIn = false;
    expect(service.toggleGoing('e1')).toBe(false);
    expect(service.isGoing('e1')).toBe(false);
  });
});
