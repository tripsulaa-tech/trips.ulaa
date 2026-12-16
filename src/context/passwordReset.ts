// "Forgot password" support.
//
// The reset email links back to /admin?pwreset=1. By the time the app has signed
// the person in, the router has usually redirected away and the query string is
// gone (admins also pass through the authenticator step first). So the flag is
// captured the moment the page loads, kept in sessionStorage for this tab, and
// shown once by AdminLayout, which then opens the Change password dialog.

const KEY = 'ulaa-password-reset';

// Runs when this module is first imported, i.e. on the very first load of the
// reset link, before any redirect.
try {
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('pwreset') === '1') {
    window.sessionStorage.setItem(KEY, '1');
  }
} catch {
  /* storage unavailable: the person can still use Change password from the menu */
}

/** True if the person arrived from a reset email and hasn't been shown the dialog yet. */
export function peekPasswordResetFlag(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Call once the dialog has been shown, so it doesn't reopen on the next page. */
export function clearPasswordResetFlag(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Where the reset email should send the person back to. */
export function passwordResetRedirectUrl(): string {
  return `${window.location.origin}/admin?pwreset=1`;
}
