import { createContext, useContext } from 'react';
import type { User } from '@supabase/supabase-js';

export type CustomerAuthResult = { ok: true } | { ok: false; message: string };

export const SIGN_IN_NOT_OPEN = "Sign-in isn't open yet. Please check back soon.";

export interface CustomerAuthContextType {
  /** The signed-in customer, or null. Never a staff session: staff use AuthContext. */
  user: User | null;
  /** True only while the saved session is being read on first load. */
  loading: boolean;
  /** Email a one-time code. Creates the account on first use. */
  sendCode: (email: string) => Promise<CustomerAuthResult>;
  /** Check the code from the email and sign in. */
  verifyCode: (email: string, code: string) => Promise<CustomerAuthResult>;
  /** Go to Google to sign in. `next` is a path on this site to open afterwards. Resolves only if it fails. */
  signInWithGoogle: (next: string) => Promise<CustomerAuthResult>;
  /** Sign out on this device only. */
  signOut: () => Promise<void>;
}

// What every page sees while customer login is switched off: signed out, and sign-in refused.
const switchedOff: CustomerAuthContextType = {
  user: null,
  loading: false,
  sendCode: async () => ({ ok: false, message: SIGN_IN_NOT_OPEN }),
  verifyCode: async () => ({ ok: false, message: SIGN_IN_NOT_OPEN }),
  signInWithGoogle: async () => ({ ok: false, message: SIGN_IN_NOT_OPEN }),
  signOut: async () => {},
};

export const CustomerAuthContext = createContext<CustomerAuthContextType>(switchedOff);

export function useCustomerAuth(): CustomerAuthContextType {
  return useContext(CustomerAuthContext);
}
