import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { usePageMeta } from '../hooks/usePageMeta';
import { pageTitle } from '../constants/site';
import { fetchMyBookings, type MyBookingsData } from '../services/api/myBookings';
import { EMPTY_PROFILE, fetchMyProfile, saveMyProfile, type MyProfile, type ProfileData } from '../services/api/myProfile';
import AccountGuide from '../components/ui/AccountGuide';
import { markAccountUpdatesSeen, useAccountUpdates } from '../hooks/useAccountUpdates';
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
const TOUR_SEEN_KEY = 'ulaa-account-tour-seen-v2';

export default function MyAccountPage() {
  usePageMeta({ title: pageTitle('My account'), path: '/me' });
  const { user, loading, signOut } = useCustomerAuth();
  const desktop = useIsDesktop();
  const [data, setData] = useState<MyBookingsData | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab | null>(null);
  const [selected, setSelected] = useState<Selected>(null);
  const [profile, setProfile] = useState<MyProfile>(EMPTY_PROFILE);
  const [guideOpen, setGuideOpen] = useState(false);
  const userId = user?.id;
  const { items: updates } = useAccountUpdates();

  // Opening the account is how a customer "sees" the outcome of a change request (the toast already told them),
  // so clear the badge. Their bookings reload on this page anyway, so any applied change shows up.
  useEffect(() => {
    if (userId && updates.length > 0) void markAccountUpdatesSeen(updates.map((u) => u.id));
  }, [userId, updates]);

  // Load the saved profile (contacts, travellers, checklist, preferences, referral code). If the
  // database function isn't installed yet the page simply works with empty defaults.
  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchMyProfile().then((p) => { if (active) setProfile(p); }).catch(() => { /* defaults */ });
    return () => { active = false; };
  }, [userId]);

  // First time inside the account: show the short tour once per device.
  useEffect(() => {
    if (!userId) return;
    try {
      if (localStorage.getItem(TOUR_SEEN_KEY)) return;
      localStorage.setItem(TOUR_SEEN_KEY, '1');
    } catch { return; }
    const id = window.setTimeout(() => setGuideOpen(true), 800);
    return () => window.clearTimeout(id);
  }, [userId]);

  const updateProfile = useCallback(async (patch: Partial<ProfileData>): Promise<boolean> => {
    const before = profile;
    const next: MyProfile = { ...before, data: { ...before.data, ...patch } };
    setProfile(next); // show the change straight away
    try {
      await saveMyProfile(next.data);
      return true;
    } catch {
      setProfile(before);
      return false;
    }
  }, [profile]);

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
  const albums = new Set(live.filter((b) => isPast(b) && b.album_published && b.trip_slug).map((b) => b.trip_slug));
  const known = new Set(people.map((p) => p.key));
  const extraTravellers = (profile.data.travellers ?? []).filter((t) => !known.has(`${t.full_name.trim().toLowerCase()}|${t.phone.replace(/\D/g, '')}`)).length;
  const counts: Record<Tab, number> = {
    upcoming: lists.upcoming.length, past: lists.past.length, cancelled: lists.cancelled.length,
    waitlist: waitlist.length, details: 0,
    payments: bookings.reduce((n, b) => n + b.payments.length, 0),
    photos: albums.size,
    travellers: people.length + extraTravellers,
    rewards: 0,
  };
  // Open on the first tab that has something in it, until the customer picks one.
  const firstFilled = (['upcoming', 'past', 'cancelled', 'waitlist'] as Tab[]).find((t) => counts[t] > 0);
  const activeTab: Tab = tab ?? firstFilled ?? 'upcoming';
  const dueSoon = lists.upcoming.filter((b) => isActiveUpcoming(b) && balanceOf(b) > 0);

  const view: ViewProps = {
    user, data, bookings, profile, updateProfile, onShowGuide: () => setGuideOpen(true),
    failed, onRetry: () => { void load(); },
    tab: activeTab, setTab,
    lists, waitlist, people, counts,
    nothingAtAll: !!data && bookings.length === 0 && waitlist.length === 0,
    dueSoon, overdueCount: dueSoon.filter(isOverdue).length,
    onOpen: setSelected,
    signOut: () => { void signOut(); },
  };

  return (
    <Layout darkHeader hideFooterOnMobile>
      {desktop ? <DesktopView {...view} /> : <MobileView {...view} />}
      <DetailView selected={selected} onClose={() => setSelected(null)} profile={profile} updateProfile={updateProfile} />
      <AccountGuide open={guideOpen} onClose={() => setGuideOpen(false)} signedIn />
    </Layout>
  );
}
