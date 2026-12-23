// Google sign-in leaves the page. What a visitor had already typed into the booking form is kept here
// (this tab only) so it is still there when they come back.
import type { RebookPerson } from './rebookPrefill';

const KEY = 'ulaa-typed-before-signin';

export function keepTypedDetails(person: RebookPerson): void {
  try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), person })); } catch { /* private mode */ }
}

/** Reads once. Anything older than 15 minutes is ignored. */
export function takeTypedDetails(): Partial<RebookPerson> {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (!raw) return {};
    const { at, person } = JSON.parse(raw) as { at: number; person: RebookPerson };
    return Date.now() - at < 15 * 60 * 1000 ? person : {};
  } catch { return {}; }
}
