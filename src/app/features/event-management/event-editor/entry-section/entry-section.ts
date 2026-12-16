import { Component, ElementRef, Injector, afterNextRender, inject, viewChild } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Choice, ChoiceGroup } from '../../../../shared/choice-group/choice-group';
import { EditorSection } from '../editor-section/editor-section';
import { EntryMode } from '../../../../core/models/event.model';
import { EventEditorFormStore } from '../event-editor-form.store';

const ENTRY_CHOICES: Choice<EntryMode>[] = [
  { value: 'free', label: 'Gratis', color: 'var(--ev-free)' },
  { value: 'paid', label: 'A pagamento', color: 'var(--ev-price)' },
  { value: 'unknown', label: 'Non lo so' },
];

/** "4 · Ingresso": free, its price in euro, or not known yet. Gratis green and A pagamento amber, as on the
 * cards; «Non lo so» in the form's sky blue. */
@Component({
  selector: 'app-entry-section',
  host: { class: 'block' },
  imports: [ReactiveFormsModule, EditorSection, ChoiceGroup],
  templateUrl: './entry-section.html',
})
export class EntrySection {
  protected readonly store = inject(EventEditorFormStore);
  protected readonly controls = this.store.form.controls;
  protected readonly entryChoices = ENTRY_CHOICES;
  private readonly injector = inject(Injector);
  private readonly price = viewChild<ElementRef<HTMLInputElement>>('price');

  /** «A pagamento» picked: the price, just shown under it, comes into view (mid-screen, clear of the sticky
   * button) and takes the focus, so it's typed straight away, the keyboard up on a phone. Focused first,
   * without a scroll of its own: the one scroll is ours, smooth unless motion is reduced. */
  protected revealPrice(): void {
    if (this.store.entry() !== 'paid') return;
    afterNextRender(
      () => {
        const input = this.price()?.nativeElement;
        if (!input) return;
        input.focus({ preventScroll: true });
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        input.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      },
      { injector: this.injector },
    );
  }
}
