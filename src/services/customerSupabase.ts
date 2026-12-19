import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * A second Supabase client used ONLY for customer sign-in.
 *
 * Staff (admin/sales) and customers share one website address, and a Supabase client keeps its
 * session in the browser under a storage key. If customers used the staff client, a customer
 * session would be mistaken for a staff session (and dropped by AuthContext, which signs out any
 * login that is not on the admins list), and a staff login would replace a customer's. A different
 * storage key keeps the two completely apart: this client can never see a staff session and the
 * staff client can never see this one.
 *
 * Created on first use, so while customer login is switched off nothing is created or read.
 */
let client: SupabaseClient | null = null;

export function getCustomerSupabase(): SupabaseClient {
  if (!client) {
    const url = import.meta.env.VITE_SUPABASE_URL as string;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
    client = createClient(url || 'https://placeholder.supabase.co', key || 'placeholder-key', {
      auth: {
        storageKey: 'ulaa-customer-auth',
        persistSession: true,
        autoRefreshToken: true,
        // "Continue with Google" returns to /sign-in with a short-lived ?code=. PKCE keeps real
        // tokens out of the URL and means the staff client (which uses the default implicit flow)
        // never picks up a customer's redirect. The client only exchanges a ?code= it started
        // itself, so unrelated ?code= links (game rooms, etc.) are ignored.
        flowType: 'pkce',
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}
