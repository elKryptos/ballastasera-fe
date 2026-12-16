import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { catchError, map, of } from 'rxjs';
import { danceStyleColor, inDanceStyleOrder } from '../../../../core/config/dance-styles';
import { DanceStylesService } from '../../../../core/services/dance-styles.service';
import { RequestField } from '../../../../shared/request-field/request-field';
import { FormTip } from '../../../../shared/form-tip/form-tip';
import { Choice, ChoiceGroup } from '../../../../shared/choice-group/choice-group';
import { EditorSection } from '../editor-section/editor-section';
import { EVENT_TYPE_CHOICES, REGULAR_EVENT_TYPES } from '../../../../core/config/event-types';
import { EVENT_TYPE_LABELS } from '../../../../core/config/map-pins';
import { EventType } from '../../../../core/models/event.model';
import { DESCRIPTION_MAX_LENGTH, EventEditorFormStore } from '../event-editor-form.store';

/** "1 · La serata": the title, its kind (the venue's, at a venue), the styles danced and a description.
 * Whoever proposes a night is asked less: «Serata», a congress or a concert, and a title they're
 * encouraged to give but may leave to the venue's name. */
/** A proposed night's kinds, each in its colour (--ev-kind-* in styles.css); the first, «Serata», mint. */
const KIND_COLORS: Partial<Record<EventType, string>> = {
  CONGRESS: 'var(--ev-kind-congress)',
  CONCERT: 'var(--ev-kind-concert)',
};

@Component({
  selector: 'app-basics-section',
  host: { class: 'block' },
  imports: [ReactiveFormsModule, EditorSection, RequestField, ChoiceGroup, FormTip],
  templateUrl: './basics-section.html',
})
export class BasicsSection {
  protected readonly store = inject(EventEditorFormStore);
  protected readonly controls = this.store.form.controls;
  protected readonly descriptionMaxLength = DESCRIPTION_MAX_LENGTH;
  /** The kinds the form allows (EventEditorFormStore.allowedKinds), as the form lists them. Locked in
   * at a venue, every regular kind, greyed with the venue's picked. A proposed night's first kind is
   * just «Serata», whichever the venue makes it. */
  protected readonly typeChoices = computed((): Choice<EventType>[] => {
    const allowed = this.store.allowedKinds();
    if (this.store.proposing()) {
      return allowed.map((value, index) => ({
        value,
        label: index === 0 ? 'Serata' : EVENT_TYPE_LABELS[value],
        color: KIND_COLORS[value] ?? 'var(--ev-kind-event)',
      }));
    }
    const shown = allowed.length === 1 ? REGULAR_EVENT_TYPES : allowed;
    return EVENT_TYPE_CHOICES.filter((choice) => shown.includes(choice.value));
  });
  /** Why a title helps, while it may be left empty: what the night is called without one. */
  protected readonly titleHint = computed(() => {
    if (!this.store.titleOptional()) return undefined;
    const name = this.store.venue()?.name;
    return `Con un titolo la serata si riconosce meglio. Se lo lasci vuoto useremo ${name ? `«${name}»` : 'il nome del locale'}.`;
  });
  protected readonly styleChoices = toSignal(
    inject(DanceStylesService)
      .getDanceStyles()
      .pipe(
        map((styles): Choice<number>[] =>
          inDanceStyleOrder(styles).map((style) => ({
            value: style.id,
            label: style.name,
            color: danceStyleColor(style),
          })),
        ),
        catchError(() => of<Choice<number>[]>([])),
      ),
    { initialValue: [] as Choice<number>[] },
  );
}
