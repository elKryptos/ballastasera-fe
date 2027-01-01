import { Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { EditorSection } from '../editor-section/editor-section';
import { DESCRIPTION_MAX_LENGTH, EventEditorFormStore } from '../event-editor-form.store';

/** "Descrizione", the last block of a proposed night: the most to type, and it may be left empty. In the
 * admin's and the organizers' form it's in BasicsSection. */
@Component({
  selector: 'app-description-section',
  host: { class: 'block' },
  imports: [ReactiveFormsModule, EditorSection],
  template: `
    <app-editor-section title="Descrizione" sectionId="editor-description-title" note="facoltativa">
      <textarea id="editor-description" rows="3" aria-labelledby="editor-description-title" [formControl]="control"
        [maxlength]="maxLength" placeholder="Puoi incollare il testo del post di Instagram"
        class="request-input h-24!"></textarea>
    </app-editor-section>
  `,
})
export class DescriptionSection {
  protected readonly control = inject(EventEditorFormStore).form.controls.description;
  protected readonly maxLength = DESCRIPTION_MAX_LENGTH;
}
