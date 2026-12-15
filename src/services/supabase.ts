import { createClient } from '@supabase/supabase-js';
import { rewriteLegacyImageUrls } from '../utils/storageUrls';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase environment variables are missing. Some features may not work.');
}

// Admin edits (trip details, card feature tags, etc.) need to show up on the
// public site immediately. Without this, the browser's default HTTP cache
// can serve a stale response to an identical GET request instead of hitting
// the network, since Supabase's REST API doesn't always send an explicit
// no-store header — so a change made in Admin could take a while to appear.
// Forcing `cache: 'no-store'` on every request makes every read live.
//
// Images live in Cloudflare R2 (see cloudflare/image-worker). Rows copied from an
// older Supabase project can still hold old Supabase Storage links, and those
// projects may be over quota or paused. So every JSON response from the database
// API is passed through rewriteLegacyImageUrls(): any old Supabase image link is
// swapped for its Cloudflare URL before the app sees it. Rows that already hold
// Cloudflare URLs are untouched.
const noStoreFetch: typeof fetch = async (input, init) => {
  const res = await fetch(input, { ...init, cache: 'no-store' });

  const url =
    typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
  const isDataApi = url.includes('/rest/v1/');
  const isJson = (res.headers.get('content-type') || '').includes('json');
  if (!isDataApi || !isJson || res.status === 204 || !res.body) return res;

  const text = await res.clone().text();
  const rewritten = rewriteLegacyImageUrls(text);
  if (rewritten === text) return res;

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  return new Response(rewritten, { status: res.status, statusText: res.statusText, headers });
};

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  { global: { fetch: noStoreFetch } }
);
