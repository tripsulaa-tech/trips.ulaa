import { getCaptchaToken } from '../utils/captcha';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';
import type { Session, User } from '@supabase/supabase-js';
import { AuthContext } from './useAuth';
import type { MfaState } from './useAuth';
import { dropLeftoverPushSubscription, removePushSubscriptionOnSignOut } from '../services/push';
import { rememberName } from '../utils/rememberedNames';
import { setSessionRole } from './permissions';
import './passwordReset';
import { endGoogleSignIn, isGoogleSignInPending, rejectGoogleSignIn } from './staffGoogle';
import type { AdminRole } from './permissions';

// `user` means "a signed-in ADMIN (or sales login) who has completed two-factor
// (AAL2)", not just "someone with a Supabase session". Getting there takes three
// server confirmed steps:
//   1. the password or Google account is valid             (Supabase Auth)
//   2. the account is on the admin allowlist, with a role  (admin_role)
//   3. a TOTP code was verified for this session (AAL2)    (Supabase MFA)
//      (admins only: a sales login stops after step 2.)
// `role` says which kind of login it is ('admin' or the restricted 'sales');
// see permissions.ts for what each may do.
// Between 2 and 3 `user` stays null and `mfa` says which prompt to show, so
// the route guards in AppRouter (which only look at `user`) keep working.
// The database enforces the same rule independently: is_admin() requires an
// AAL2 token (see add_admin_mfa_step2_enforce.sql).

// null = couldn't tell (e.g. offline) — callers must not sign anyone out on it.
async function checkAllowlisted(): Promise<boolean | null> {
  const { data, error } = await supabase.rpc('is_admin_allowlisted');
  if (error) return null;
  return data === true;
}

// Which role this account has: 'admin' | 'sales', 'none' = definitely not on the
// allowlist, null = couldn't tell (e.g. offline) — callers must not sign anyone
// out on it. Falls back to the plain allowlist check (everyone on it is an
// admin) on a database that hasn't had add_sales_role.sql run yet.
async function fetchRole(): Promise<AdminRole | 'none' | null> {
  const { data, error } = await supabase.rpc('admin_role');
  if (!error) return data === 'admin' || data === 'sales' ? data : 'none';
  if (error.code === 'PGRST202' || /could not find the function/i.test(error.message ?? '')) {
    const ok = await checkAllowlisted();
    return ok === null ? null : ok ? 'admin' : 'none';
  }
  return null;
}

// Where a sales login stands (see add_salespeople.sql). A database that hasn't
// had that file run yet has no such function: treat the login as active.
async function fetchSalesStatus(): Promise<'active' | 'pending' | 'disabled' | null> {
  const { data, error } = await supabase.rpc('my_sales_status');
  if (!error) return data === 'active' || data === 'pending' ? data : 'disabled';
  return error.code === 'PGRST202' ? 'active' : null;
}

// Signed in, but not (or no longer) a staff login: drop the session. After a
// Google attempt, say why, and end only this browser's session (the same Google
// account may be a customer who is signed in elsewhere).
function dropNonStaffSession() {
  if (isGoogleSignInPending()) {
    rejectGoogleSignIn();
    void supabase.auth.signOut({ scope: 'local' });
  } else {
    void supabase.auth.signOut();
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [mfa, setMfa] = useState<MfaState>(null);
  const [role, setRole] = useState<AdminRole | null>(null);
  const [loading, setLoading] = useState(true);
  // Id (and role) of the user already confirmed as allowlisted, so token
  // refreshes don't repeat the server check.
  const allowlistedId = useRef<string | null>(null);
  const knownRole = useRef<AdminRole | null>(null);
  const cancelled = useRef(false);

  const resolve = useCallback(async (session: Session | null) => {
    const finish = (u: User | null, m: MfaState) => {
      if (cancelled.current) return;
      // The role is only exposed once sign-in is complete, like `user`.
      const r = u ? knownRole.current : null;
      setSessionRole(r);
      setRole(r);
      setUser(u);
      setMfa(m);
      setLoading(false);
    };

    if (!session) {
      allowlistedId.current = null;
      knownRole.current = null;
      // Nobody is signed in: make sure this browser isn't still subscribed to
      // admin push notifications from an earlier session.
      void dropLeftoverPushSubscription();
      finish(null, null);
      return;
    }

    if (allowlistedId.current !== session.user.id) {
      const found = await fetchRole();
      if (cancelled.current) return;
      if (found === 'none') {
        // Definitely not an admin: drop the session.
        allowlistedId.current = null;
        knownRole.current = null;
        dropNonStaffSession();
        finish(null, null);
        return;
      }
      if (found === null) {
        finish(null, null); // unknown: keep the session, show the login screen
        return;
      }
      allowlistedId.current = session.user.id;
      knownRole.current = found;
    }

    // Sales logins need no authenticator step, with either sign-in method.
    // (The database applies the same rule, see add_sales_role.sql.)
    if (knownRole.current === 'sales') {
      const status = await fetchSalesStatus();
      if (cancelled.current) return;
      if (status === 'disabled') {
        allowlistedId.current = null;
        knownRole.current = null;
        dropNonStaffSession();
        finish(null, null);
      } else if (status === 'pending') {
        finish(null, { kind: 'onboard' });
      } else {
        finish(status === 'active' ? session.user : null, null);
      }
      return;
    }

    const { data: aal, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (cancelled.current) return;
    if (error || !aal) {
      finish(null, null);
      return;
    }
    if (aal.currentLevel === 'aal2') {
      finish(session.user, null);
      return;
    }
    // Password-only session: needs a code (factor exists) or enrolment (none).
    if (aal.nextLevel === 'aal2') {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      if (cancelled.current) return;
      const factor = factors?.totp?.[0]; // verified TOTP factors only
      finish(null, factor ? { kind: 'verify', factorId: factor.id } : { kind: 'enroll' });
      return;
    }
    finish(null, { kind: 'enroll' });
  }, []);

  useEffect(() => {
    cancelled.current = false;
    supabase.auth.getSession().then(({ data: { session } }) => resolve(session));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      // Deferred: supabase-js can deadlock if another supabase call is awaited
      // directly inside this callback.
      setTimeout(() => { void resolve(session); }, 0);
    });

    return () => {
      cancelled.current = true;
      subscription.unsubscribe();
    };
  }, [resolve]);

  // A Google sign-in that reached a staff login is finished: remember the name
  // for the greeting, as the password form does.
  useEffect(() => {
    if (!(user || mfa) || !isGoogleSignInPending()) return;
    endGoogleSignIn();
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) rememberName(data.user.email, data.user.user_metadata?.display_name);
    });
  }, [user, mfa]);

  const signIn = async (email: string, password: string) => {
    endGoogleSignIn();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken: await getCaptchaToken() },
    });
    if (error) throw error;
    // Valid credentials are not enough — the account must be on the admin
    // allowlist. Fail like a wrong password so the login screen doesn't reveal
    // that some other (non-admin) account exists. The MFA prompt that follows
    // is driven by the auth-state listener above.
    const found = await fetchRole();
    if (found !== 'admin' && found !== 'sales') {
      await supabase.auth.signOut();
      throw new Error('Invalid login credentials');
    }
    // For the greeting on the next visit. Salespeople's names are copied here
    // from the Salespeople page (see add_salesperson_admin_actions.sql).
    rememberName(email, data.user?.user_metadata?.display_name);
  };

  const signOut = async () => {
    // Stop admin notifications on this device while we can still authenticate.
    await removePushSubscriptionOnSignOut();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const completeMfa = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    await resolve(session);
  };

  return (
    <AuthContext.Provider value={{ user, role, loading, mfa, signIn, signOut, completeMfa }}>
      {children}
    </AuthContext.Provider>
  );
}
