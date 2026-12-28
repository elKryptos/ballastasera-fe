import { Component, input, output } from '@angular/core';

/** The foot of a long form (the nights' editor, «Segnala un locale»): its «Salva», always in reach over a
 * fade (.ev-dock), under the errors the page puts in it. Editing something saved it does as the account's
 * bar: «Modifiche non salvate» and «Annulla» while something's changed, and «Salva» only then. */
@Component({
  selector: 'app-form-dock',
  host: {
    class:
      'ev-dock z-10 -mx-4 flex flex-col gap-2 bg-linear-to-t from-ground to-transparent px-4 pt-7 @3xl:items-end @3xl:from-76% @5xl:-mx-8 @5xl:px-8',
    // On a phone the note has a line of its own: the fade stays above it, or the page would show through.
    '[class]': "editing() && changed() ? 'from-88%' : 'from-76%'",
  },
  template: `
    <ng-content />
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      @if (editing() && changed()) {
      <p class="basis-full text-[0.8125rem] font-bold text-lead @3xl:basis-auto">Modifiche non salvate</p>
      <button type="button" [disabled]="busy()" (click)="undone.emit()"
        class="h-13 cursor-pointer rounded-2xl border border-(--ev-edge) bg-(--ev-raised) px-5 text-base font-extrabold text-(--ev-text) disabled:cursor-default disabled:opacity-50">
        Annulla
      </button>
      }
      <button type="submit" [disabled]="busy() || (editing() && !changed())"
        class="h-13 grow cursor-pointer rounded-2xl bg-rose text-base font-extrabold text-(--ev-on-rose) disabled:cursor-default disabled:opacity-50 @3xl:w-80 @3xl:grow-0">
        {{ busy() ? busyLabel() : label() }}
      </button>
    </div>
  `,
})
export class FormDock {
  readonly label = input.required<string>();
  readonly busyLabel = input('Salvataggio…');
  readonly busy = input(false);
  /** It edits something saved, rather than sending something new. */
  readonly editing = input(false);
  /** It would save something other than what's saved. */
  readonly changed = input(false);
  /** «Annulla»: the page puts back what was saved. */
  readonly undone = output<void>();
}
