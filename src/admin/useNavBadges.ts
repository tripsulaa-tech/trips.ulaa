import { useEffect, useState } from 'react';
import { getAllUpcomingTripsAdmin, getWaitlistEntries } from '../services/api';
import { fetchChangeRequests, fetchCustomerAccounts, type CustomerAccount } from '../services/api/adminAccounts';
import { supabase } from '../services/supabase';
import { getSessionRole } from '../context/permissions';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import type { Enquiry } from '../types/types-index';
import type { Hub } from './salesCredit';
import { upcomingEnquiries, loadSalesEnquiries, salesQueues, waitlistTasks, localDay } from './salesQueues';

/**
 * Numbers shown as badges in the admin sidebar, the menu button and the sales bottom bar.
 * Every number is "items still waiting for action", so it drops as work is done.
 *   desk       sales only   Today's worklist (same queue as the dashboard's "Today on your desk")
 *   enquiries  both         New enquiries still to contact (same rule as the "To contact" chip)
 *   waitlist   both         Seats ready to offer, or offers expiring within 24 hours

 *   changes    admin        Customer change requests (name, phone ...) still open, one per booking
 *   accounts   admin        New customer sign-ins not yet seen on the Accounts page
 *   referrals  admin        Referral claims waiting for a decision
 *              sales        Credits ready to be paid to this salesperson
 */
export type NavBadges = Partial<Record<'desk' | 'enquiries' | 'waitlist' | 'referrals' | 'changes' | 'accounts', number>>;

// Every admin page renders its own sidebar and bottom bar, so they are rebuilt on each page change.
// The numbers therefore live here, outside React, and each new copy starts from the last known
// values instead of from nothing: badges never blink off while the next page loads.
let cache: NavBadges = {};
let cacheRole: string | null = null;
let cachedAt = 0;
let inflight: Promise<void> | null = null;
const listeners = new Set<(b: NavBadges) => void>();

// When the Accounts page was last looked at on this device: the newest account it showed.
const ACCOUNTS_SEEN_KEY = 'admin-accounts-seen-at';
// Nothing saved yet (first visit on this device): count the last 7 days as new.
const FIRST_VISIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function accountsSeenAt(): number {
  try {
    const n = Number(window.localStorage.getItem(ACCOUNTS_SEEN_KEY));
    if (n > 0) return n;
  } catch {
    // Storage unavailable: fall back to the first-visit window.
  }
  return Date.now() - FIRST_VISIT_WINDOW_MS;
}

/** Called by the Accounts page once its list is on screen: clears the badge. */
export function markAccountsSeen(rows: CustomerAccount[]) {
  if (rows.length === 0) return;
  const newest = Math.max(...rows.map(r => Date.parse(r.created_at)));
  try {
    window.localStorage.setItem(ACCOUNTS_SEEN_KEY, String(newest));
  } catch {
    return; // Cannot remember it, so leave the badge as it is.
  }
  cache = { ...cache, accounts: 0 };
  listeners.forEach(l => l(cache));
}

const live = (e: Enquiry) =>
  !e.deleted_at && !e.cancelled_at && !e.is_no_show && e.journey_stage !== 'not_interested' && e.journey_stage !== 'completed';

async function compute(role: 'admin' | 'sales'): Promise<NavBadges> {
  const [enq, trips, wait, hub, changes, accounts] = await Promise.allSettled([
    loadSalesEnquiries(),
    getAllUpcomingTripsAdmin(),
    getWaitlistEntries(),
    supabase.rpc('sales_hub'),
    role === 'admin' ? fetchChangeRequests('open') : Promise.resolve([]),
    role === 'admin' ? fetchCustomerAccounts() : Promise.resolve([]),
  ]);
  const next: NavBadges = {};
  const upcoming = trips.status === 'fulfilled' ? trips.value : [];
  const all = enq.status === 'fulfilled' ? enq.value : null;
  const enquiries = all && role === 'sales' ? upcomingEnquiries(all, upcoming) : all;

  if (enquiries) {
    if (role === 'sales') next.desk = salesQueues(enquiries, localDay(new Date()), upcoming).today.length;
    // "To contact": a live enquiry still at its first stage. A salesperson sees their own and unclaimed ones.
    const fresh = enquiries.filter(e => live(e) && e.journey_stage === 'new_enquiry');
    if (role === 'admin') {
      next.enquiries = fresh.length;
    } else {
      const mineOrFree = new Set<string>();
      let ownersKnown = true;
      for (let i = 0; i < fresh.length; i += 400) {
        const ids = fresh.slice(i, i + 400).map(e => e.id);
        const { data, error } = await supabase.rpc('enquiry_ownership', { p_ids: ids });
        if (error) { ownersKnown = false; break; }
        for (const o of (data ?? []) as { id: string; handler: string | null; mine: boolean }[]) {
          if (!o.handler || o.mine) mineOrFree.add(o.id);
        }
      }
      if (ownersKnown) next.enquiries = fresh.filter(e => mineOrFree.has(e.id)).length;
    }
  }
  if (wait.status === 'fulfilled' && trips.status === 'fulfilled') {
    next.waitlist = waitlistTasks(wait.value, upcoming, new Date()).filter(t => t.urgent).length;
  }
  if (hub.status === 'fulfilled' && !hub.value.error && hub.value.data) {
    const h = hub.value.data as Hub;
    next.referrals = h.admin
      ? h.rows.filter(r => r.claimant && r.decision === 'Pending').length
      : h.rows.filter(r => r.seller === h.me && r.state === 'Ready').length;
  }
  if (role === 'admin' && changes.status === 'fulfilled') {
    // One task per booking (or per customer, for requests with no booking), not one per edited field.
    next.changes = new Set(changes.value.map(r => r.enquiry_id ?? r.customer_email ?? r.id)).size;
  }
  if (role === 'admin' && accounts.status === 'fulfilled') {
    const seenAt = accountsSeenAt();
    next.accounts = accounts.value.filter(a => Date.parse(a.created_at) > seenAt).length;
  }
  return next;
}

function refreshBadges(): Promise<void> {
  if (inflight) return inflight;
  const role = getSessionRole();
  if (!role) return Promise.resolve();
  inflight = (async () => {
    try {
      const next = await compute(role);
      // A source that failed this time keeps its previous number instead of vanishing.
      cache = { ...(cacheRole === role ? cache : {}), ...next };
      cacheRole = role;
      cachedAt = Date.now();
      listeners.forEach(l => l(cache));
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export function useNavBadges(): NavBadges {
  const [badges, setBadges] = useState<NavBadges>(() => (cacheRole === getSessionRole() ? cache : {}));

  useEffect(() => {
    listeners.add(setBadges);
    // First load, or the numbers are a few seconds old: read now (useLiveRefresh only reacts to later changes).
    if (cacheRole !== getSessionRole() || Date.now() - cachedAt > 5_000) {
      refreshBadges().catch(() => { /* the next change or tick retries */ });
    }
    return () => { listeners.delete(setBadges); };
  }, []);

  useLiveRefresh(
    ['enquiries', 'payments', 'upcoming_trips', 'waitlist', 'referrals'],
    refreshBadges,
    { pollMs: 60_000, minGapMs: 2_000 },
  );

  return badges;
}

/** A link's accessible name with its badge count, e.g. "Enquiries, 5 pending". The badge itself is aria-hidden. */
export const badgeLabel = (label: string, count: number, what = 'pending') =>
  count > 0 ? `${label}, ${count > 99 ? 'more than 99' : count} ${what}` : label;
