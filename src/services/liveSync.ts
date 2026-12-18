import { supabase } from './supabase';

// =============================================
// Live sync: one shared "something changed" feed
// =============================================
// Admin, Sales and the public site all need to see each other's changes at
// once. Listening to every data table directly does not work for everyone
// (a sales login is blocked from the enquiries table; a visitor is not allowed
// to read a trip that was just hidden), so supabase/migration/add_live_signal.sql
// adds a tiny `live_signal` table: one row per watched table whose `version`
// goes up on every insert/update/delete. It carries no business data.
//
// This module keeps ONE Realtime channel open for the whole app, tells each
// listener which table changed, and the listener re-reads its own data through
// the API it already uses (so every role still only sees what it may see).
//
// If the migration has not been run, or the connection drops, nothing breaks:
// useLiveRefresh (src/hooks/useLiveRefresh.ts) still re-reads on focus, on
// coming back online and on a timer.

export type LiveTable =
  | 'upcoming_trips' | 'completed_trips' | 'testimonials' | 'gallery' | 'trip_leaders' | 'site_content'
  | 'enquiries' | 'payments' | 'waitlist' | 'activity_log' | 'trip_finance_snapshots'
  | 'salespeople' | 'salesperson_events' | 'travel_card_settings' | 'referrals'
  | 'creator_collaborations' | 'creator_collab_brands' | 'creator_rate_calculations'
  | 'invoice_generator_invoices';

type Listener = (table: LiveTable | '*') => void;

const listeners = new Map<Listener, Set<LiveTable> | null>();
let channel: ReturnType<typeof supabase.channel> | null = null;
let hadFirstSubscribe = false;
let authWatching = false;

function dispatch(table: LiveTable | '*') {
  for (const [listener, wanted] of [...listeners]) {
    if (table === '*' || !wanted || wanted.has(table)) {
      try { listener(table); } catch (err) { console.error(err); }
    }
  }
}

// Who may see which change signal depends on who is signed in (visitors only get the public
// tables; Admin and Sales get everything). So when someone signs in or out, the channel is
// reopened under the new identity and every listener re-reads.
function watchAuth() {
  if (authWatching) return;
  authWatching = true;
  supabase.auth.onAuthStateChange(event => {
    if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT') return;
    // Not inside the auth callback itself: calling the client from there can deadlock.
    setTimeout(() => {
      if (!channel) return;
      supabase.removeChannel(channel);
      channel = null;
      hadFirstSubscribe = false;
      open();
      dispatch('*');
    }, 0);
  });
}

function open() {
  watchAuth();
  if (channel) return;
  channel = supabase
    .channel(`live-signal-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'live_signal' }, payload => {
      const row = (payload.new ?? {}) as { tbl?: string };
      if (row.tbl) dispatch(row.tbl as LiveTable);
    })
    .subscribe(status => {
      if (status === 'SUBSCRIBED') {
        // After a reconnect, anything may have changed while we were away.
        if (hadFirstSubscribe) dispatch('*');
        hadFirstSubscribe = true;
      }
    });
}

function closeIfIdle() {
  if (listeners.size > 0 || !channel) return;
  supabase.removeChannel(channel);
  channel = null;
  hadFirstSubscribe = false;
}

/** Calls `listener` whenever one of `tables` changes (or on a reconnect, with '*').
 *  Returns an unsubscribe function. */
export function onLiveChange(tables: readonly LiveTable[] | null, listener: Listener): () => void {
  listeners.set(listener, tables ? new Set(tables) : null);
  open();
  return () => {
    listeners.delete(listener);
    closeIfIdle();
  };
}
