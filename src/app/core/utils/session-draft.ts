/** A form filled in signed out, kept in sessionStorage while its author signs in with Google (D19):
 * this tab only, like the returnUrl, and read once. Past maxAgeMs it's dropped, so a later visit
 * doesn't bring back what they may have given up on. Storage off, nothing is kept and the form is filled
 * in again. */
export interface SessionDraft<T> {
  keep(value: T): void;
  take(): T | null;
  drop(): void;
}

export function sessionDraft<T>(key: string, maxAgeMs: number): SessionDraft<T> {
  return {
    keep(value) {
      try {
        sessionStorage.setItem(key, JSON.stringify({ value, at: Date.now() }));
      } catch {
        // Storage off: nothing kept.
      }
    },
    take() {
      try {
        const raw = sessionStorage.getItem(key);
        sessionStorage.removeItem(key);
        if (!raw) return null;
        const { value, at } = JSON.parse(raw) as { value: T; at: number };
        return typeof at === 'number' && Date.now() - at <= maxAgeMs && value != null ? value : null;
      } catch {
        return null;
      }
    },
    drop() {
      try {
        sessionStorage.removeItem(key);
      } catch {
        // Nothing kept, then.
      }
    },
  };
}
