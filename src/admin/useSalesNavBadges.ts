import { useEffect, useState } from 'react';
import { getAllUpcomingTripsAdmin } from '../services/api';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { loadSalesEnquiries, salesQueues, localDay } from './salesQueues';

/** Counts shown on the sales bottom bar, keyed by tab id (see SalesBottomNav). */
export type SalesNavBadges = Partial<Record<'desk' | 'enquiries', number>>;

// Every admin page renders its own copy of the bottom bar, so the bar is rebuilt on each tab
// change. The numbers therefore live here, outside React, and each new copy starts from the last
// known values instead of from nothing: badges never blink off while the next page loads.
let cache: SalesNavBadges = {};
let cachedAt = 0;
let inflight: Promise<void> | null = null;
const listeners = new Set<(b: SalesNavBadges) => void>();

function refreshBadges(): Promise<void> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const [enquiries, trips] = await Promise.all([loadSalesEnquiries(), getAllUpcomingTripsAdmin()]);
      const queues = salesQueues(enquiries, localDay(new Date()), trips);
      cache = { desk: queues.today.length, enquiries: queues.new.length };
      cachedAt = Date.now();
      listeners.forEach(l => l(cache));
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/**
 * Live numbers for the sales bottom bar, from the same queues the dashboard's
 * "Today on your desk" card uses, so the badge and the page always agree:
 *   desk       - Today's worklist (overdue / due today calls, new leads, leads without a next step)
 *   enquiries  - New leads nobody has answered yet
 * These are the items still waiting, so they drop as work is done. Re-read quietly (no spinner,
 * errors ignored) on any enquiry / payment / trip change, on a timer, and when the bar first appears.
 */
export function useSalesNavBadges(): SalesNavBadges {
  const [badges, setBadges] = useState<SalesNavBadges>(cache);

  useEffect(() => {
    listeners.add(setBadges);
    setBadges(cache);
    // First load, or the numbers are a few seconds old: read now (useLiveRefresh only reacts to later changes).
    if (Date.now() - cachedAt > 5_000) refreshBadges().catch(() => { /* the next change or tick retries */ });
    return () => { listeners.delete(setBadges); };
  }, []);

  useLiveRefresh(
    ['enquiries', 'payments', 'upcoming_trips', 'referrals'],
    refreshBadges,
    { pollMs: 60_000, minGapMs: 2_000 },
  );

  return badges;
}
