import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { catchError, map, of } from 'rxjs';
import { DanceStylesService } from '../../../../core/services/dance-styles.service';
import { RequestField } from '../../../../shared/request-field/request-field';
import { Choice, ChoiceGroup } from '../../../../shared/choice-group/choice-group';
import { EditorSection } from '../editor-section/editor-section';
import { EVENT_TYPE_CHOICES, REGULAR_EVENT_TYPES } from '../../../../core/config/event-types';
import { EventEditorFormStore } from '../event-editor-form.store';

/** "1 · La serata": the title, its kind (the venue's, at a venue), the styles danced and a description. */
@Component({
  selector: 'app-basics-section',
  host: { class: 'block' },
  imports: [ReactiveFormsModule, EditorSection, RequestField, ChoiceGroup],
  templateUrl: './basics-section.html',
})
export class BasicsSection {
  protected readonly store = inject(EventEditorFormStore);
  protected readonly controls = this.store.form.controls;
  /** The kinds the form allows (EventEditorFormStore.allowedKinds), as the form lists them. Locked in
   * at a venue, every regular kind, greyed with the venue's picked. */
  protected readonly typeChoices = computed(() => {
    const allowed = this.store.allowedKinds();
    const shown = allowed.length === 1 ? REGULAR_EVENT_TYPES : allowed;
    return EVENT_TYPE_CHOICES.filter((choice) => shown.includes(choice.value));
  });
  protected readonly styleChoices = toSignal(
    inject(DanceStylesService)
      .getDanceStyles()
      .pipe(
        map((styles): Choice<number>[] => styles.map((style) => ({ value: style.id, label: style.name }))),
        catchError(() => of<Choice<number>[]>([])),
      ),
    { initialValue: [] as Choice<number>[] },
  );
}
