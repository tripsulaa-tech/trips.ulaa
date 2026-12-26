import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { usePageMeta } from '../hooks/usePageMeta';
import { pageTitle } from '../constants/site';
import { fetchMyBookings, type MyBookingsData } from '../services/api/myBookings';
import { EMPTY_PROFILE, fetchMyProfile, saveMyProfile, type MyProfile, type ProfileData } from '../services/api/myProfile';
import AccountGuide from '../components/ui/AccountGuide';
import { setAvatar } from '../hooks/useAvatar';
import { usePullToRefresh } from '../hooks/usePullToRefresh';
import { ArrowDown } from '@phosphor-icons/react';
import { isAvatarUrl } from '../services/avatarStorage';
import { markAccountUpdatesSeen, useAccountUpdates } from '../hooks/useAccountUpdates';
import DesktopView from './my-account/DesktopView';
import MobileView from './my-account/MobileView';
import { DetailView } from './my-account/parts';
import {
  balanceOf, greetingName, isActiveUpcoming, isCancelled, isOverdue, isPast, peopleFrom, whatsAppDraftFor, type Selected, type Tab, type ViewProps,
} from './my-account/helpers';
import { setAccountWhatsAppMessage } from '../utils/accountWhatsApp';

/**
 * The signed-in customer's trips, laid out like a shopping app's "My orders".
 * Phones and desktops get separate designs (MobileView / DesktopView) fed from the same data.
 */
const TOUR_SEEN_KEY = 'ulaa-account-tour-seen-v2';
const TAB_KEY = 'ulaa:account:tab';
const SCROLL_KEY = 'ulaa:account:scroll';
const KNOWN_TABS: Tab[] = ['upcoming', 'past', 'cancelled', 'waitlist', 'payments', 'photos', 'travellers', 'rewards', 'details', 'notifications'];

/** The tab and each tab's scroll position are kept for the browser session, so coming back to the account
 *  (from another page, a refresh, or another tab) lands exactly where the customer left off. */
function loadTab(): Tab | null {
  try { const t = sessionStorage.getItem(TAB_KEY) as Tab | null; return t && KNOWN_TABS.includes(t) ? t : null; } catch { return null; }
}
function loadScrolls(): Record<string, number> {
  try { return JSON.parse(sessionStorage.getItem(SCROLL_KEY) || '{}') as Record<string, number>; } catch { return {}; }
}

export default function MyAccountPage() {
  usePageMeta({ title: pageTitle('My account'), path: '/me' });
  const { user, loading, signOut } = useCustomerAuth();
  const desktop = useIsDesktop();
  const [data, setData] = useState<MyBookingsData | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTabState] = useState<Tab | null>(loadTab);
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
    fetchMyProfile().then((p) => {
      if (!active) return;
      setProfile(p);
      setAvatar(userId, isAvatarUrl(p.data.avatar_url) ? p.data.avatar_url : null);
    }).catch(() => { /* defaults */ });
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

  const reloadAll = useCallback(async () => {
    await Promise.all([
      load(),
      fetchMyProfile().then(setProfile).catch(() => { /* keep what we have */ }),
    ]);
  }, [load]);
  const { pull, refreshing } = usePullToRefresh(reloadAll, !!userId && !desktop);

  const contentReady = !!data || failed;
  const scrolls = useRef<Record<string, number>>(loadScrolls());
  const restoreFor = useRef<string | null>(tab ?? '__first');
  const trackedKey = useRef<string>('');

  // The tab actually shown (the first filled one until the customer picks one) is what we key scroll by.
  const shownKey = tab ?? '__first';
  useEffect(() => { trackedKey.current = shownKey; }, [shownKey]);

  const setTab = useCallback((next: Tab) => {
    scrolls.current[trackedKey.current] = window.scrollY;
    try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify(scrolls.current)); sessionStorage.setItem(TAB_KEY, next); } catch { /* ignore */ }
    restoreFor.current = next;
    setTabState(next);
  }, []);

  // Back to the phone's Profile menu: no section picked. The menu keeps its own scroll position.
  const toMenu = useCallback(() => {
    scrolls.current[trackedKey.current] = window.scrollY;
    try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify(scrolls.current)); sessionStorage.removeItem(TAB_KEY); } catch { /* ignore */ }
    restoreFor.current = '__first';
    setTabState(null);
  }, []);

  // Remember how far down the current tab is scrolled (only once its content is on screen, so a short
  // loading page can't overwrite the saved position with 0).
  useEffect(() => {
    if (!userId || !contentReady) return;
    const onScroll = () => {
      scrolls.current[trackedKey.current] = window.scrollY;
      try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify(scrolls.current)); } catch { /* ignore */ }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [userId, contentReady]);

  // Put the saved position back once the tab's content exists (after first load, and after every tab switch).
  useLayoutEffect(() => {
    if (!contentReady || restoreFor.current === null) return;
    restoreFor.current = null;
    window.scrollTo({ top: scrolls.current[shownKey] ?? 0, behavior: 'instant' as ScrollBehavior });
  }, [contentReady, shownKey]);

  // The WhatsApp message follows the open tab: every "Message us on WhatsApp" button on the account (and the floating one)
  // opens a chat that already says what this page is about. Cleared on leaving so other pages keep their own message.
  const whatsAppMessage = (() => {
    if (!user) return '';
    const liveBookings = (data?.bookings ?? []).filter((b) => !isCancelled(b));
    const ppl = peopleFrom(data?.bookings ?? []);
    const shownTab: Tab = tab ?? (['upcoming', 'past', 'cancelled', 'waitlist'] as Tab[]).find((t) => {
      if (t === 'waitlist') return (data?.waitlist ?? []).length > 0;
      if (t === 'cancelled') return (data?.bookings ?? []).some(isCancelled);
      if (t === 'past') return liveBookings.some(isPast);
      return liveBookings.some((b) => !isPast(b));
    }) ?? 'upcoming';
    // On the phone's Profile menu no section is open, so the message stays general.
    if (!desktop && tab === null) return `Hi Ulaa team! This is ${greetingName(ppl, profile, user)}. I need help with my account.`;
    return whatsAppDraftFor(shownTab, {
      name: greetingName(ppl, profile, user),
      upcoming: liveBookings.filter((b) => !isPast(b)),
      past: liveBookings.filter(isPast),
      cancelled: (data?.bookings ?? []).filter(isCancelled),
      waitlist: data?.waitlist ?? [],
      referralCode: profile.referral_code,
    });
  })();
  useEffect(() => {
    setAccountWhatsAppMessage(whatsAppMessage || null);
  }, [whatsAppMessage]);
  useEffect(() => () => setAccountWhatsAppMessage(null), []);

  if (loading) {
    return (
      <Layout>
        <section className="flex min-h-[70vh] items-center justify-center bg-background px-4 pt-28">
          <p className="text-body text-dark-muted" role="status">Loading your account…</p>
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
    notifications: 0,
  };
  // Open on the first tab that has something in it, until the customer picks one.
  const firstFilled = (['upcoming', 'past', 'cancelled', 'waitlist'] as Tab[]).find((t) => counts[t] > 0);
  const activeTab: Tab = tab ?? firstFilled ?? 'upcoming';
  const dueSoon = lists.upcoming.filter((b) => isActiveUpcoming(b) && balanceOf(b) > 0);

  const view: ViewProps = {
    user, data, bookings, profile, updateProfile, onShowGuide: () => setGuideOpen(true),
    failed, onRetry: () => { void load(); },
    tab: activeTab, setTab, atMenu: tab === null, toMenu,
    lists, waitlist, people, counts,
    nothingAtAll: !!data && bookings.length === 0 && waitlist.length === 0,
    dueSoon, overdueCount: dueSoon.filter(isOverdue).length,
    onOpen: setSelected,
    signOut: () => { void signOut(); },
    whatsAppMessage,
  };

  return (
    <Layout hideFooterOnMobile hideHeaderOnMobile>
      {(pull > 0 || refreshing) && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center" style={{ transform: `translateY(${pull * 0.6}px)` }} role="status" aria-label={refreshing ? 'Refreshing' : 'Pull to refresh'}>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-primary shadow-warm-lg">
            {refreshing
              ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              : <ArrowDown size={18} weight="bold" style={{ transform: `rotate(${pull >= 70 ? 180 : 0}deg)`, transition: 'transform 150ms' }} aria-hidden="true" />}
          </span>
        </div>
      )}
      {desktop ? <DesktopView {...view} /> : <MobileView {...view} />}
      <DetailView selected={selected} onClose={() => setSelected(null)} profile={profile} updateProfile={updateProfile} />
      <AccountGuide open={guideOpen} onClose={() => setGuideOpen(false)} signedIn />
    </Layout>
  );
}
