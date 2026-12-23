// Remembers the code from a salesperson's share link (?ref=CODE), so the booking
// form is still filled in after the visitor browses other pages or comes back.
const KEY = 'ulaa-referral';
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

const fromUrl = () => new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase() ?? '';

/** Call once when the app loads, before any navigation drops the query string. */
export function rememberReferral(): void {
  const code = fromUrl();
  if (!code) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    // Storage unavailable: the link still fills the form on this page.
  }
}

/** The code to prefill: the current link's, else the last one visited. */
export function getReferral(): string {
  const code = fromUrl();
  if (code) return code;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as { code?: unknown; at?: number } | null;
    return typeof saved?.code === 'string' && Date.now() - (saved.at ?? 0) < KEEP_MS ? saved.code : '';
  } catch {
    return '';
  }
}
