import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { catchError, map, of } from 'rxjs';
import { inDanceStyleOrder } from '../../../../core/config/dance-styles';
import { DanceStyleDto } from '../../../../core/models/dance-style.model';
import { DanceStylesService } from '../../../../core/services/dance-styles.service';
import { FormTip } from '../../../../shared/form-tip/form-tip';
import { RequestField } from '../../../../shared/request-field/request-field';
import { Choice, ChoiceGroup } from '../../../../shared/choice-group/choice-group';
import { EditorSection } from '../editor-section/editor-section';
import { EVENT_TYPE_CHOICES, REGULAR_EVENT_TYPES, isSpecialEventType } from '../../../../core/config/event-types';
import { EVENT_TYPE_LABELS } from '../../../../core/config/map-pins';
import { pinKindLabel } from '../pin-kind-label';
import { EventType } from '../../../../core/models/event.model';
import { DESCRIPTION_MAX_LENGTH, EventEditorFormStore } from '../event-editor-form.store';
import { StylePicker } from './style-picker/style-picker';

/** A venue's kind in a sentence. Not a generic place's: it has no word of its own. */
const VENUE_KIND_WORDS: Partial<Record<EventType, string>> = {
  SCHOOL: 'una scuola',
  CLUB: 'una discoteca',
  BAR: 'un bar',
  RESTAURANT: 'un ristorante',
};

/** "La serata": the title, its kind (the venue's, at a venue), the styles danced and a description.
 * Whoever proposes a night is asked less: «Serata», a congress or a concert, and a title they're
 * encouraged to give but may leave to the venue's name, after the rest; the description is
 * DescriptionSection's. */
@Component({
  selector: 'app-basics-section',
  host: { class: 'block' },
  imports: [NgTemplateOutlet, ReactiveFormsModule, EditorSection, RequestField, ChoiceGroup, FormTip, StylePicker],
  templateUrl: './basics-section.html',
})
export class BasicsSection {
  protected readonly store = inject(EventEditorFormStore);
  protected readonly controls = this.store.form.controls;
  protected readonly descriptionMaxLength = DESCRIPTION_MAX_LENGTH;
  /** The kinds the form allows (EventEditorFormStore.allowedKinds), as the form lists them. Locked in
   * at a venue, every regular kind, greyed with the venue's picked. A proposed night's first kind is
   * just «Serata», under the pin its place gives it. */
  protected readonly typeChoices = computed((): Choice<EventType>[] => {
    const allowed = this.store.allowedKinds();
    if (this.store.proposing()) {
      return allowed.map((value, index) => ({
        value,
        label: index === 0 ? 'Serata' : EVENT_TYPE_LABELS[value],
        eventPin: index === 0 ? this.store.serataKind() : value,
      }));
    }
    const shown = allowed.length === 1 ? REGULAR_EVENT_TYPES : allowed;
    return EVENT_TYPE_CHOICES.filter((choice) => shown.includes(choice.value));
  });
  /** What a proposed night's pin will be on the map, and where it comes from: the place's, unless it's a
   * congress (it has a note of its own) or a concert, picked at a venue all the same. */
  protected readonly pinHint = computed(() => {
    const kind = this.store.pinKind();
    const label = pinKindLabel(kind);
    const place = this.store.placeKind();
    if (isSpecialEventType(kind)) {
      const venue = place && VENUE_KIND_WORDS[place];
      return `Sulla mappa: ${label}${venue ? `, anche se il locale è ${venue}` : ''}.`;
    }
    if (!place) return 'Il pin cambia con il locale che scegli in «Dove».';
    const from = this.store.placeMode() === 'address' ? 'in piazza o al parco' : 'come il locale';
    return `Sulla mappa: ${label}, ${from}. È un congresso o un concerto? Sceglilo qui.`;
  });
  /** Why a title helps, while it may be left empty: what the night is called without one. */
  protected readonly titleHint = computed(() => {
    if (!this.store.titleOptional()) return undefined;
    const name = this.store.venue()?.name;
    return `Con un titolo la serata si riconosce meglio. Se lo lasci vuoto useremo ${name ? `«${name}»` : 'il nome del locale'}.`;
  });
  /** Undefined while they load. */
  protected readonly styles = toSignal(
    inject(DanceStylesService)
      .getDanceStyles()
      .pipe(map(inDanceStyleOrder), catchError(() => of<DanceStyleDto[]>([]))),
  );
}
