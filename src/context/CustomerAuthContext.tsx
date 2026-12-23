import { getCaptchaToken } from '../utils/captcha';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getCustomerSupabase } from '../services/customerSupabase';
import { CUSTOMER_LOGIN_ENABLED, CUSTOMER_GOOGLE_LOGIN_ENABLED, CUSTOMER_EMAIL_CODE_ENABLED } from '../constants/features';
import { safeNextPath } from '../utils/safeNextPath';
import { SIGN_IN_NEXT_KEY } from './signInNext';
import {
  CustomerAuthContext,
  SIGN_IN_NOT_OPEN,
  type CustomerAuthContextType,
  type CustomerAuthResult,
} from './useCustomerAuth';

// Turn Supabase's error codes into something a customer can act on.
function messageFor(error: { code?: string; message?: string }): string {
  switch (error.code) {
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many tries. Please wait a minute and try again.';
    case 'otp_disabled':
    case 'signup_disabled':
      return SIGN_IN_NOT_OPEN;
    case 'otp_expired':
      return 'That code is wrong or has expired. Ask for a new one.';
    case 'provider_disabled':
    case 'oauth_provider_not_supported':
      return CUSTOMER_EMAIL_CODE_ENABLED
        ? 'Google sign-in is not available right now. Please use an email code instead.'
        : "Google sign-in isn't available right now. Please try again later, or message us on WhatsApp.";
    case 'validation_failed':
    case 'email_address_invalid':
      return 'Please enter a valid email address.';
    case 'email_address_not_authorized':
      return "We couldn't send the email right now. Please message us on WhatsApp and we'll help.";
    default:
      return 'Something went wrong. Please try again.';
  }
}

const normalise = (email: string) => email.trim().toLowerCase();

function LiveCustomerAuth({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { auth } = getCustomerSupabase();
    let active = true;
    auth.getSession()
      .then(({ data }) => { if (active) setSession(data.session); })
      .catch(() => { /* treated as signed out */ })
      .finally(() => { if (active) setLoading(false); });
    const { data: { subscription } } = auth.onAuthStateChange((_event, next) => {
      if (active) setSession(next);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const sendCode = useCallback(async (email: string): Promise<CustomerAuthResult> => {
    if (!CUSTOMER_EMAIL_CODE_ENABLED) return { ok: false, message: SIGN_IN_NOT_OPEN };
    const { error } = await getCustomerSupabase().auth.signInWithOtp({
      email: normalise(email),
      options: { shouldCreateUser: true, captchaToken: await getCaptchaToken() },
    });
    return error ? { ok: false, message: messageFor(error) } : { ok: true };
  }, []);

  const verifyCode = useCallback(async (email: string, code: string): Promise<CustomerAuthResult> => {
    if (!CUSTOMER_EMAIL_CODE_ENABLED) return { ok: false, message: SIGN_IN_NOT_OPEN };
    const { error } = await getCustomerSupabase().auth.verifyOtp({
      email: normalise(email),
      token: code.replace(/\s+/g, ''),
      type: 'email',
    });
    return error ? { ok: false, message: messageFor(error) } : { ok: true };
  }, []);

  const signInWithGoogle = useCallback(async (next: string): Promise<CustomerAuthResult> => {
    if (!CUSTOMER_GOOGLE_LOGIN_ENABLED) return { ok: false, message: SIGN_IN_NOT_OPEN };
    // Remember where to go afterwards. Kept here (not in the redirect URL) so the redirect address
    // is always exactly "<site>/sign-in", which is what gets allow-listed in Supabase.
    try { sessionStorage.setItem(SIGN_IN_NEXT_KEY, safeNextPath(next)); } catch { /* private mode: falls back to /me */ }
    const { error } = await getCustomerSupabase().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/sign-in`,
        // Always let the customer pick the account (shared phones and laptops).
        queryParams: { prompt: 'select_account' },
      },
    });
    // On success the browser is already leaving for Google.
    return error ? { ok: false, message: messageFor(error) } : { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    await getCustomerSupabase().auth.signOut({ scope: 'local' });
  }, []);

  const value = useMemo<CustomerAuthContextType>(
    () => ({ user: session?.user ?? null, loading, sendCode, verifyCode, signInWithGoogle, signOut }),
    [session, loading, sendCode, verifyCode, signInWithGoogle, signOut],
  );

  return <CustomerAuthContext.Provider value={value}>{children}</CustomerAuthContext.Provider>;
}

/** Wraps the public site. While customer login is switched off it adds nothing at all. */
export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  return CUSTOMER_LOGIN_ENABLED ? <LiveCustomerAuth>{children}</LiveCustomerAuth> : <>{children}</>;
}
