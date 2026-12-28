import { Signal, computed, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { map } from 'rxjs';

export interface TrackedChanges {
  /** The form would save something other than what's saved. False until markSaved(). */
  changed: Signal<boolean>;
  /** What the form holds now is what's saved. */
  markSaved: () => void;
}

/** Whether a form has something to save. Compared by what it would save (`content`), not by the form's
 * dirty flag: a field changed and put back is no change. Call it in an injection context. */
export function trackChanges(form: AbstractControl, content: () => unknown): TrackedChanges {
  const edits = toSignal(form.valueChanges.pipe(map((_, index) => index + 1)), { initialValue: 0 });
  const saved = signal<string | null>(null);
  const now = () => JSON.stringify(content());
  const changed = computed(() => {
    edits();
    const last = saved();
    return last !== null && now() !== last;
  });
  return { changed, markSaved: () => saved.set(now()) };
}
