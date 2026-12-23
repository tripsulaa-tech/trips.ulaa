// Password rules for admin and sales logins, used by Change password and first-time setup.
// Supabase does the hashing. These checks only decide which passwords are accepted here, so keep
// the same minimum length set in Supabase (Authentication settings) for direct API calls.

export const MIN_PASSWORD_LENGTH = 10;

/** Words that make a password easy to guess, however many digits follow them. */
const GUESSABLE = /(password|passw0rd|qwerty|welcome|letmein|iloveyou|admin|ulaa|123456|abcdef)/i;

/** The first problem with a new password, or '' if it passes the rules. */
export function passwordProblem(password: string): string {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`;
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'The password needs at least one letter and one number.';
  if (GUESSABLE.test(password) || /(.)\1{3,}/.test(password)) return 'That password is too easy to guess. Avoid common words and repeats.';
  return '';
}

/** True if the password appears in a known data leak (Have I Been Pwned). Only the first 5
 *  characters of its SHA-1 hash leave the browser, never the password. If the service can't be
 *  reached this returns false, so an outage never stops someone changing their password. */
export async function isLeakedPassword(password: string): Promise<boolean> {
  try {
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password));
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const res = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return false;
    const suffix = hash.slice(5);
    return (await res.text()).split('\n').some(line => line.startsWith(`${suffix}:`));
  } catch {
    return false;
  }
}
