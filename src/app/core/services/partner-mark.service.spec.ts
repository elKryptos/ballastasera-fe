import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AuthService } from './auth.service';
import { EventsService } from './events.service';
import { PartnerMarkChange, PartnerMarkService } from './partner-mark.service';

describe('PartnerMarkService', () => {
  let service: PartnerMarkService;
  let answers: Subject<{ going: boolean; lookingForPartner: boolean }>[];
  let save: Subject<void>;
  const user = signal<{ userId: string } | null>({ userId: 'u1' });

  beforeEach(() => {
    user.set({ userId: 'u1' });
    answers = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { currentUser: user } },
        {
          provide: EventsService,
          useValue: {
            getMyAttendance: () => {
              const answer = new Subject<{ going: boolean; lookingForPartner: boolean }>();
              answers.push(answer);
              return answer;
            },
            addAttendance: () => (save = new Subject<void>()),
          },
        },
      ],
    });
    service = TestBed.inject(PartnerMarkService);
  });

  const answer = (lookingForPartner: boolean) => {
    answers.at(-1)!.next({ going: true, lookingForPartner });
    answers.at(-1)!.complete();
  };

  it('asks once a night at a time, and again once answered', () => {
    service.ask('e1');
    service.ask('e1');
    expect(answers).toHaveLength(1);
    answer(true);
    expect(service.isOn('e1')).toBe(true);
    service.ask('e1');
    expect(answers).toHaveLength(2);
  });

  it("isn't undone by an answer that left before the change", () => {
    service.ask('e1');
    service.toggle('e1');
    expect(answers[0].observed).toBe(false);
    expect(service.isOn('e1')).toBe(true);
  });

  it("doesn't ask while a change is being saved: the answer could be from before it", () => {
    service.toggle('e1');
    service.ask('e1');
    expect(answers).toHaveLength(0);
    save.complete();
    service.ask('e1');
    expect(answers).toHaveLength(1);
  });

  it('puts back a change the backend refused, and says it was undone', () => {
    const changes: PartnerMarkChange[] = [];
    service.changes.subscribe((change) => changes.push(change));
    service.toggle('e1');
    save.error(new Error('no'));
    expect(service.isOn('e1')).toBe(false);
    expect(service.isSaving('e1')).toBe(false);
    expect(changes).toEqual([
      { eventId: 'e1', on: true },
      { eventId: 'e1', on: false, undone: true },
    ]);
  });

  it('puts nothing back on a night no longer gone to', () => {
    service.ask('e1');
    answer(true);
    service.toggle('e1');
    service.forget('e1');
    save.error(new Error('no'));
    expect(service.isOn('e1')).toBe(false);
  });

  describe('says what came of a change', () => {
    let told: string[];
    const toggle = () => service.toggle('e1', () => told.push('saved'), () => told.push('refused'));
    beforeEach(() => (told = []));

    it('only once the backend has answered', () => {
      toggle();
      expect(told).toEqual([]);
      save.complete();
      expect(told).toEqual(['saved']);
      toggle();
      save.error(new Error('no'));
      expect(told).toEqual(['saved', 'refused']);
    });

    it.each(['complete', 'error'] as const)('not once Ci vado is taken back (%s)', (how) => {
      toggle();
      service.forget('e1');
      save[how](undefined as never);
      expect(told).toEqual([]);
    });

    it.each(['complete', 'error'] as const)('not to someone else signed in meanwhile (%s)', (how) => {
      toggle();
      user.set({ userId: 'u2' });
      save[how](undefined as never);
      expect(told).toEqual([]);
    });
  });

  it("keeps each viewer's own", () => {
    service.toggle('e1');
    user.set({ userId: 'u2' });
    expect(service.isOn('e1')).toBe(false);
    expect(service.isSaving('e1')).toBe(false);
  });
});
