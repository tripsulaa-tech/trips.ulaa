// "Continue with Google" for staff (admin and sales logins).
//
// Google only proves who the person is. Access is still decided by the admin
// allowlist, and admins still need their authenticator code (see AuthContext.tsx).

import { supabase } from '../services/supabase';

// Set while a Google sign-in is in progress (survives the trip to Google and back).
const PENDING = 'ulaa-staff-google';
// Why the last Google sign-in failed, shown once by AdminLogin.
const NOTICE = 'ulaa-staff-google-error';

const NO_ACCESS = "That Google account doesn't have access. Use the email your staff login was created with.";
const FAILED = "Google sign-in didn't complete. Please try again, or use your email and password.";

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    /* storage unavailable: sign-in still works, only the error message is lost */
  }
}

export const isGoogleSignInPending = () => read(PENDING) === '1';
export const endGoogleSignIn = () => write(PENDING, null);
export const peekGoogleError = () => read(NOTICE) ?? '';
export const clearGoogleError = () => write(NOTICE, null);

/** The Google account that came back is not an active staff login. */
export function rejectGoogleSignIn(): void {
  write(NOTICE, NO_ACCESS);
}

// Runs on first load: did Google (or Supabase) send the person back with an error?
if (typeof window !== 'undefined' && isGoogleSignInPending()) {
  const fromQuery = new URLSearchParams(window.location.search);
  const fromHash = new URLSearchParams(window.location.hash.slice(1));
  if (fromQuery.has('error') || fromHash.has('error')) {
    write(NOTICE, FAILED);
    endGoogleSignIn();
  }
}

export async function signInWithGoogle(): Promise<void> {
  clearGoogleError();
  write(PENDING, '1');
  // Come back to whichever app started this: Just Jini or the admin panel.
  const path = window.location.pathname.startsWith('/justjini') ? '/justjini' : '/admin';
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}${path}`,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) {
    endGoogleSignIn();
    throw error;
  }
}
