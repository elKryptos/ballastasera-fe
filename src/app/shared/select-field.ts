/** Spartan's select as one of the forms' fields (TimeSelect, CitySelect). Bound with [class], never as a
 * plain class attribute: the trigger has a `class` input, and a static attribute would also land on its
 * inline host, painting stray rounded patches around the button. Spartan marks it invalid itself
 * (data-matches-spartan-invalid, from the select's form control). Its height is set on data-size, where
 * Spartan sets its own: a plain h-12 loses to it. */
export const SELECT_TRIGGER_CLASS =
  'w-full rounded-[0.875rem] border-(--ev-edge) bg-(--ev-surface) px-3.5 text-base text-(--ev-text) data-[size=default]:h-12 data-placeholder:text-muted data-[matches-spartan-invalid=true]:border-(--ev-error)';

/** Its list, opened in an overlay outside the page: .ev-overlay (styles.css) gives it the page's colours. */
export const SELECT_MENU_CLASS = 'ev-overlay max-h-72 rounded-[0.875rem] p-1';
