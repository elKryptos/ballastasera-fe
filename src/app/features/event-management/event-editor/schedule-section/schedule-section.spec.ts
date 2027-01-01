import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventType } from '../../../../core/models/event.model';
import { VenuesService } from '../../../../core/services/venues.service';
import { EventEditorFormStore } from '../event-editor-form.store';
import { ScheduleSection } from './schedule-section';

const DAY = `${new Date().getFullYear() + 1}-11-14`;

describe('ScheduleSection', () => {
  const open = async (kind: EventType = 'CONGRESS') => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        EventEditorFormStore,
        { provide: VenuesService, useValue: {} },
      ],
    });
    const store = TestBed.inject(EventEditorFormStore);
    store.scope.set('admin');
    store.form.controls.eventType.setValue(kind);
    const fixture = TestBed.createComponent(ScheduleSection);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      store,
      /** What paints the field's border red (DayPicker's trigger class). */
      marked: (id: string) => root.querySelector(`#${id}`)!.closest('app-day-picker')!.matches('.ng-invalid.ng-touched'),
      alert: () => root.querySelector('[role=alert]')?.textContent ?? null,
    };
  };

  it('marks the day a congress ends when only that is missing, and says so', async () => {
    const { fixture, store, marked, alert } = await open();
    const { schedule } = store.form.controls;
    schedule.patchValue({ date: DAY, start: '18:00', end: '23:00' });
    await fixture.whenStable();
    expect(marked('editor-end-date')).toBe(false);

    store.form.markAllAsTouched();
    await fixture.whenStable();
    expect(marked('editor-end-date')).toBe(true);
    expect(marked('editor-date')).toBe(false);
    expect(alert()).toBe('Inserisci il giorno in cui finisce.');

    schedule.controls.endDate.setValue(DAY);
    await fixture.whenStable();
    expect(marked('editor-end-date')).toBe(false);
    expect(alert()).toBeNull();
  });

  it('marks both days of a congress when nothing is filled in, and asks for all of it', async () => {
    const { fixture, store, marked, alert } = await open();
    store.form.markAllAsTouched();
    await fixture.whenStable();
    expect(marked('editor-date')).toBe(true);
    expect(marked('editor-end-date')).toBe(true);
    expect(alert()).toBe('Inserisci il giorno e gli orari.');
  });

  it('asks a night for its day and times when it is saved empty, until they are in', async () => {
    const { fixture, store, alert } = await open('EVENT');
    expect(alert()).toBeNull();
    store.form.markAllAsTouched();
    await fixture.whenStable();
    expect(alert()).toBe('Inserisci il giorno e gli orari.');

    store.form.controls.schedule.patchValue({ date: DAY, start: '21:00', end: '23:00' });
    await fixture.whenStable();
    expect(alert()).toBeNull();
  });
});
