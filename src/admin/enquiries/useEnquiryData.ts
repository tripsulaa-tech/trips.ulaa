import { useState, useEffect, useRef } from 'react';
import { getEnquiries, getAllUpcomingTripsAdmin, getAllCompletedTripsAdmin } from '../../services/api';
import { subscribeToTable } from '../../services/realtime';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { useToast } from '../../components/ui/useToast';
import type { Enquiry, UpcomingTrip, CompletedTrip } from '../../types/types-index';

/** Owns the three core data lists AdminEnquiries renders from — enquiries,
 *  upcoming trips, and completed trips — plus the initial load-on-mount and
 *  the `load()`/`setTrips` re-fetchers other handlers call after a mutation.
 *  Extracted from AdminEnquiries.tsx (see that file's history for the
 *  original single-component version). */
export function useEnquiryData() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [trips, setTrips] = useState<UpcomingTrip[]>([]);
  // Only used to resolve trip titles / tell a genuinely-deleted trip apart
  // from one that simply graduated into a completed album (see
  // sync_started_trip_albums in schema.sql — the album keeps the same id,
  // but the upcoming_trips row itself gets removed once the album is
  // published). Not refreshed after every mutation like `trips` is, since
  // it's only needed for this lookup, not for editing/booking flows.
  const [completedTrips, setCompletedTrips] = useState<CompletedTrip[]>([]);
  const [loading, setLoading] = useState(true);
  // True once the first upcoming-trips request has finished (the sales list is filtered by it).
  const [tripsLoaded, setTripsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  // Website enquiries that arrived while this page was already open. Shown as a
  // banner (see AdminEnquiries) so a new lead is never missed, even when the
  // table is filtered to another trip or scrolled out of view.
  const [newArrivals, setNewArrivals] = useState<Enquiry[]>([]);
  // Ids already seen. null until the first load finishes, so the initial list
  // is never reported as "new".
  const seenIds = useRef<Set<string> | null>(null);
  const toast = useToast();

  const noteArrivals = (rows: Enquiry[]) => {
    const seen = seenIds.current;
    if (!seen) {
      seenIds.current = new Set(rows.map(r => r.id));
      return;
    }
    const fresh = rows.filter(r => !seen.has(r.id));
    if (fresh.length === 0) return;
    fresh.forEach(r => seen.add(r.id));
    // Only website enquiries: the ones a person logs by hand are already known to them.
    const fromWebsite = fresh.filter(r => r.source === 'website' && !r.deleted_at);
    if (fromWebsite.length > 0) setNewArrivals(prev => [...fromWebsite, ...prev]);
  };

  const dismissNewArrivals = () => setNewArrivals([]);

  const load = () => {
    getEnquiries()
      .then(data => { noteArrivals(data); setEnquiries(data); setLoadError(false); })
      .catch(err => {
        console.error(err);
        setLoadError(true);
        const detail = err instanceof Error && err.message ? ` (${err.message})` : (err as { message?: string })?.message ? ` (${(err as { message?: string }).message})` : '';
        toast.error(`Couldn't load the enquiries${detail}. Please try again.`);
      })
      .finally(() => setLoading(false));
  };

  const retry = () => { setLoading(true); load(); };

  useEffect(() => {
    load();
    getAllUpcomingTripsAdmin().then(setTrips).catch(err => {
      console.error(err);
      toast.error("Couldn't load the trips list, so trip names may be missing. Please refresh.");
    }).finally(() => setTripsLoaded(true));
    getAllCompletedTripsAdmin().then(setCompletedTrips).catch(err => {
      console.error(err);
      toast.error("Couldn't load the completed trips, so some trip names may be missing. Please refresh.");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live updates — pushes a brand-new website/manual enquiry straight into
  // this list the instant it's submitted, and patches an existing row in
  // place for every other mutation (Mark Contacted, Track Payment, etc.),
  // so an admin sitting on this page never has to manually refresh to see
  // a lead that just came in or moved. Requires
  // enable_realtime_enquiries.sql to have been run — see that file.
  useEffect(() => {
    const unsubscribe = subscribeToTable('enquiries', payload => {
      if (payload.eventType === 'DELETE') {
        const oldId = (payload.old as { id?: string } | undefined)?.id;
        if (!oldId) return;
        setEnquiries(prev => prev.filter(e => e.id !== oldId));
        return;
      }
      const row = payload.new as unknown as Enquiry | undefined;
      if (!row?.id) return;
      // getEnquiries() only ever returns live (not soft-deleted) rows —
      // mirror that here so a just-soft-deleted enquiry disappears from an
      // already-open list the same way a hard delete does, instead of
      // lingering until the next manual reload.
      if (row.deleted_at) {
        setEnquiries(prev => prev.filter(e => e.id !== row.id));
        return;
      }
      noteArrivals([row]);
      setEnquiries(prev => {
        const idx = prev.findIndex(e => e.id === row.id);
        if (idx === -1) return [row, ...prev];
        return prev.map(e => (e.id === row.id ? row : e));
      });
    });
    return unsubscribe;
  }, []);

  // Live + safety net so a lead is never missed. The row push above is the fast
  // path for admins, but it cannot reach a sales login (blocked from the table),
  // and a dropped connection, a sleeping laptop or a background phone tab can
  // swallow it. So the lists also re-read from the server:
  //   - the moment the shared change feed says enquiries / payments / trips /
  //     albums / ownership changed (works for Admin and Sales alike),
  //   - whenever the tab comes back into view or gets focus,
  //   - every 30 seconds while the tab is visible.
  const refreshEnquiries = () => getEnquiries().then(data => { noteArrivals(data); setEnquiries(data); });
  useLiveRefresh(['enquiries', 'payments', 'referrals'], refreshEnquiries);
  useLiveRefresh(['upcoming_trips'], () => getAllUpcomingTripsAdmin().then(setTrips), { pollMs: false });
  useLiveRefresh(['completed_trips'], () => getAllCompletedTripsAdmin().then(setCompletedTrips), { pollMs: false });

  // A moment after any new notification (the bell has its own live connection,
  // so if the bell rings, the table follows).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeToTable('notifications', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { refreshEnquiries().catch(() => { /* silent */ }); }, 800);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { enquiries, trips, completedTrips, loading, tripsLoaded, loadError, load, retry, setTrips, newArrivals, dismissNewArrivals };
}
