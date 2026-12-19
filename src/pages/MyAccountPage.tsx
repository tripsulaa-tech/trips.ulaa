import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { usePageMeta } from '../hooks/usePageMeta';
import { pageTitle } from '../constants/site';
import { fetchMyBookings, type MyBookingsData } from '../services/api/myBookings';
import DesktopView from './my-account/DesktopView';
import MobileView from './my-account/MobileView';
import { DetailView } from './my-account/parts';
import {
  balanceOf, isActiveUpcoming, isCancelled, isOverdue, isPast, peopleFrom, type Selected, type Tab, type ViewProps,
} from './my-account/helpers';

/**
 * The signed-in customer's trips, laid out like a shopping app's "My orders".
 * Phones and desktops get separate designs (MobileView / DesktopView) fed from the same data.
 */
export default function MyAccountPage() {
  usePageMeta({ title: pageTitle('My account'), path: '/me' });
  const { user, loading, signOut } = useCustomerAuth();
  const desktop = useIsDesktop();
  const [data, setData] = useState<MyBookingsData | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab | null>(null);
  const [selected, setSelected] = useState<Selected>(null);
  const userId = user?.id;

  const load = useCallback(() => {
    setFailed(false);
    return fetchMyBookings().then(setData).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchMyBookings()
      .then((d) => { if (active) { setData(d); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [userId]);

  if (loading) {
    return (
      <Layout darkHeader>
        <section className="flex min-h-[70vh] items-center justify-center bg-background px-4 pt-28">
          <p className="text-sm text-dark-muted" role="status">Loading your account…</p>
        </section>
      </Layout>
    );
  }
  if (!user) return <Navigate to="/sign-in?next=/me" replace />;

  const bookings = data?.bookings ?? [];
  const waitlist = data?.waitlist ?? [];
  const live = bookings.filter((b) => !isCancelled(b));
  const lists = {
    upcoming: live.filter((b) => !isPast(b)).sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? '')),
    past: live.filter(isPast),
    cancelled: bookings.filter(isCancelled),
  };
  const people = peopleFrom(bookings);
  const counts: Record<Tab, number> = {
    upcoming: lists.upcoming.length, past: lists.past.length, cancelled: lists.cancelled.length,
    waitlist: waitlist.length, details: people.length,
  };
  // Open on the first tab that has something in it, until the customer picks one.
  const firstFilled = (['upcoming', 'past', 'cancelled', 'waitlist'] as Tab[]).find((t) => counts[t] > 0);
  const activeTab: Tab = tab ?? firstFilled ?? 'upcoming';
  const dueSoon = lists.upcoming.filter((b) => isActiveUpcoming(b) && balanceOf(b) > 0);

  const view: ViewProps = {
    user, data, failed, onRetry: () => { void load(); },
    tab: activeTab, setTab,
    lists, waitlist, people, counts,
    nothingAtAll: !!data && bookings.length === 0 && waitlist.length === 0,
    dueSoon, overdueCount: dueSoon.filter(isOverdue).length,
    onOpen: setSelected,
    signOut: () => { void signOut(); },
  };

  return (
    <Layout darkHeader>
      {desktop ? <DesktopView {...view} /> : <MobileView {...view} />}
      <DetailView selected={selected} onClose={() => setSelected(null)} />
    </Layout>
  );
}
