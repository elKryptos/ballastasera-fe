import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map, merge, startWith } from 'rxjs';
import { scheduleEndNote, usualStart } from '../../../../core/utils/event-schedule';
import { EditorSection } from '../editor-section/editor-section';
import { EventEditorFormStore } from '../event-editor-form.store';
import { DayPicker } from './day-picker/day-picker';
import { TimeSelect } from './time-select/time-select';

/** "2 · Quando": the day on a calendar, and the time it starts and ends from a list of quarters. An
 * end before the start is the next day, and the section says so ("Finisce sabato 15 alle 02:00").
 * A congress (EventEditorFormStore.overDays) runs over days: a day and a time to start, a day and a
 * time to end. */
@Component({
  selector: 'app-schedule-section',
  host: { class: 'block' },
  imports: [ReactiveFormsModule, RouterLink, EditorSection, DayPicker, TimeSelect],
  templateUrl: './schedule-section.html',
})
export class ScheduleSection {
  protected readonly store = inject(EventEditorFormStore);
  protected readonly schedule = this.store.form.controls.schedule;
  protected readonly controls = this.schedule.controls;
  /** The admin can make a weekly night a series instead, on its own page. */
  protected readonly offerSeries = computed(() => this.store.scope() === 'admin' && this.store.mode() === 'create');

  protected readonly endNote = toSignal(
    this.schedule.valueChanges.pipe(
      startWith(null),
      map(() => scheduleEndNote(this.schedule.getRawValue())),
    ),
    { initialValue: null },
  );

  private readonly day = toSignal(this.controls.date.valueChanges, { initialValue: this.controls.date.value });
  protected readonly start = toSignal(this.controls.start.valueChanges, { initialValue: this.controls.start.value });
  /** Where the times' lists open: Sunday's nights often start in the afternoon. */
  protected readonly usualStart = computed(() => usualStart(this.day()));

  private readonly required = [this.controls.date, this.controls.start, this.controls.end];
  /** The day or a time is missing. A congress's last day has a message of its own. Each field's own events:
   * markAllAsTouched tells the group before its fields are touched, and not again after. */
  protected readonly missing = toSignal(
    merge(...this.required.map((control) => control.events)).pipe(
      startWith(null),
      map(() => this.required.some((control) => control.invalid && control.touched)),
    ),
    { initialValue: false },
  );
}
