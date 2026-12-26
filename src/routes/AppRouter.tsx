import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CustomerAuthProvider } from '../context/CustomerAuthContext';
import { CUSTOMER_LOGIN_ENABLED } from '../constants/features';
import { useAuth } from '../context/useAuth';
import { roleCanOpenPath } from '../context/permissions';
import { motion } from 'framer-motion';
import InstallAppBanner from '../components/ui/InstallAppBanner';
import AccountWelcomeGate from '../components/layout/AccountWelcomeGate';
import AccountUpdatesWatcher from '../components/layout/AccountUpdatesWatcher';
import BottomNav from '../components/layout/BottomNav';
import SnowFall from '../components/ui/SnowFall';
import { useChristmas } from '../hooks/useChristmas';
import { scrollToInstant } from '../utils/scroll';
import BrandingFavicon from '../components/layout/BrandingFavicon';

// The browser's own back/forward scroll restoration tries to remember and
// replay scroll positions per history entry, which fights with our own
// per-route logic below (ScrollToTop / useScrollRestoration) — the two
// would both try to move the page, sometimes to different places, producing
// a visible double-jump. Taking manual control here means our logic is the
// only thing that ever moves the scroll position on navigation.
if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual';
}

// Scrolls the window to the top whenever the route changes, so navigating
// (e.g. via the footer's Upcoming Trips / Completed Trips / About / Contact
// links) always lands the user at the top of the destination page. Also
// moves keyboard/screen-reader focus to the new page, since client-side
// routing never does what a full page load does for free (reset focus to
// the top of the document).
function ScrollToTop() {
  const { pathname } = useLocation();
  // True only for the very first render of the whole app (a hard page
  // load) — focus is deliberately left alone there, since the browser's
  // own default (the document) is what's expected on first load, not an
  // immediate jump into the content. Every render after that is a
  // client-side navigation, where moving focus is the part a full page
  // load would otherwise have done for free.
  const isInitialLoad = useRef(true);

  // Layout effect (runs synchronously before paint) + an instant jump
  // instead of an animated one: the position is already correct in the
  // first frame the user sees, rather than visibly sliding into place
  // after the new page has appeared. Layout's own fade-in is the motion
  // that's actually meant to be seen.
  useLayoutEffect(() => {
    // Some pages (e.g. the completed-trips albums grid) ask to restore the
    // scroll position the user was at instead of jumping to the top — for
    // example when they follow an album's "All Albums" link back to the
    // grid they were browsing. When that flag is set for this pathname,
    // skip the reset and let the destination page's own restoration
    // handle it (see hooks/useScrollRestoration.ts).
    if (!sessionStorage.getItem(`ulaa:restoreScroll:${pathname}`)) {
      scrollToInstant(0);
    }

    if (isInitialLoad.current) {
      isInitialLoad.current = false;
      return;
    }

    // Admin routes don't render Layout's #main-content landmark (see
    // components/layout/Layout.tsx), so this simply finds nothing there
    // and no-ops. Public routes are lazy-loaded, so the destination page
    // can still be mid-Suspense (its chunk not yet fetched) at this exact
    // instant — retry across a few animation frames rather than giving up
    // immediately, the same bounded-retry shape
    // hooks/useScrollRestoration.ts uses for the same "content isn't
    // mounted yet" race. `preventScroll` avoids a second, redundant jump —
    // the scroll position was already set above.
    let cancelled = false;
    let rafId = 0;
    const deadline = performance.now() + 1000;
    const tryFocus = () => {
      if (cancelled) return;
      const main = document.getElementById('main-content');
      if (main) {
        main.focus({ preventScroll: true });
        return;
      }
      if (performance.now() < deadline) {
        rafId = requestAnimationFrame(tryFocus);
      }
    };
    rafId = requestAnimationFrame(tryFocus);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  return null;
}

// main.tsx swaps the manifest/icon links once, on the initial hard page
// load. That covers a visitor who types /admin directly, but not one who
// lands on "/" and then clicks through to /admin (or back) via client-side
// routing — the manifest link never got re-pointed for that navigation, so
// installing from the "wrong" route re-served the previous route's
// manifest. Re-run the same swap on every route change so it stays correct
// no matter how the visitor got there.
// Rendered once here, outside <Routes>, instead of inside each page's
// <Layout>. Layout used to render its own BottomNav, so navigating between
// pages unmounted and remounted it every time — replaying its entrance
// animation (so it never read as "sticky") and resetting the active-tab
// indicator's layoutId tracking (so it jumped instead of sliding). Keeping
// a single persistent instance here fixes both: it only mounts/unmounts
// when crossing the public/admin boundary, which is the one case where a
// fresh entrance is actually correct.
function PersistentBottomNav() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/admin')) return null;
  return <BottomNav />;
}

// Snow on every public page; the admin side stays clear.
function PersistentSnow() {
  const { pathname } = useLocation();
  const admin = pathname.startsWith('/admin');
  const christmas = useChristmas();
  // Swaps the whole public site to the Christmas colours (see html.xmas in globals.css).
  useEffect(() => {
    const on = christmas && !admin;
    document.documentElement.classList.toggle('xmas', on);
    // The phone's bar colour: pine for Christmas (matches --color-footer), brand brown otherwise.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', on ? '#0B2218' : '#A85A2A');
  }, [christmas, admin]);
  // Scopes the shorter desktop buttons to admin and sales pages (see globals.css).
  useEffect(() => { document.documentElement.classList.toggle('admin-ui', admin); }, [admin]);
  return admin ? null : <SnowFall />;
}


// Public Pages
const HomePage = lazy(() => import('../pages/HomePage'));
const SignInPage = lazy(() => import('../pages/SignInPage'));
const MyAccountPage = lazy(() => import('../pages/MyAccountPage'));
const UpcomingTripsPage = lazy(() => import('../pages/UpcomingTripsPage'));
const TripDetailPage = lazy(() => import('../pages/TripDetailPage'));
const CompletedTripsPage = lazy(() => import('../pages/CompletedTripsPage'));
const AlbumPage = lazy(() => import('../pages/AlbumPage'));
const AboutPage = lazy(() => import('../pages/AboutPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));
const ContactPage = lazy(() => import('../pages/ContactPage'));
const PrivacyPage = lazy(() => import('../pages/PrivacyPage'));
const TermsPage = lazy(() => import('../pages/TermsPage'));
const GamesPage = lazy(() => import('../pages/GamesPage'));
const TruthOrDarePlayPage = lazy(() => import('../pages/TruthOrDarePlayPage'));
const YaaruAvanJoinPage = lazy(() => import('../pages/YaaruAvanJoinPage'));
const DumbCharadesPlayPage = lazy(() => import('../pages/DumbCharadesPlayPage'));
const WhoAmIPlayPage = lazy(() => import('../pages/WhoAmIPlayPage'));
const FindMyTwinJoinPage = lazy(() => import('../pages/FindMyTwinJoinPage'));

// Admin Pages
const AdminLogin = lazy(() => import('../admin/AdminLogin'));
const Referrals = lazy(() => import('../admin/Referrals'));
const AdminDashboard = lazy(() => import('../admin/AdminDashboard'));
const AdminTrips = lazy(() => import('../admin/AdminTrips'));
const AdminSalesTrips = lazy(() => import('../admin/AdminSalesTrips'));
const AdminAlbums = lazy(() => import('../admin/AdminAlbums'));
const AdminTripFinance = lazy(() => import('../admin/AdminTripFinance'));
const AdminEnquiries = lazy(() => import('../admin/enquiries/AdminEnquiries'));
const AdminEnquiryDetail = lazy(() => import('../admin/enquiries/AdminEnquiryDetail'));
const AdminTravellers = lazy(() => import('../admin/travellers/AdminTravellers'));
const AdminAccounts = lazy(() => import('../admin/accounts/AdminAccounts'));
const AdminChangeRequests = lazy(() => import('../admin/accounts/AdminChangeRequests'));
const AdminWaitlist = lazy(() => import('../admin/AdminWaitlist'));
const AdminReports = lazy(() => import('../admin/AdminReports'));
const AdminAbout = lazy(() => import('../admin/AdminAbout'));
const AdminHomePage = lazy(() => import('../admin/AdminHomePage'));
const AdminTripLeaders = lazy(() => import('../admin/AdminTripLeaders'));
const AdminTravelCards = lazy(() => import('../admin/AdminTravelCards'));
const AdminLogoStudio = lazy(() => import('../admin/AdminLogoStudio'));
const AdminChristmas = lazy(() => import('../admin/AdminChristmas'));
const AdminGames = lazy(() => import('../admin/AdminGames'));
const AdminSalespeople = lazy(() => import('../admin/AdminSalespeople'));
const SalesProfile = lazy(() => import('../admin/SalesProfile'));

const PageLoader = () => (
  <div className="fixed inset-0 bg-background flex items-center justify-center z-50">
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
      className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full"
    />
  </div>
);

// Just Jini is its own app now (justjini.html, its own manifest and install icon), so it
// can't be reached by client-side routing from here: this router belongs to the public
// site / admin pages. Old /admin links into it are sent there with a full page load.
function JustJiniRedirect({ tab }: { tab?: 'invoice' | 'rate' }) {
  const { search } = useLocation();
  useEffect(() => {
    const params = new URLSearchParams(search);
    if (tab) params.set('tab', tab);
    const qs = params.toString();
    window.location.replace(`/justjini${qs ? `?${qs}` : ''}`);
  }, [search, tab]);
  return <PageLoader />;
}

// Signed-in admins pass; a sales login additionally only gets the few pages in
// permissions.ts (dashboard, trips list, enquiries, waitlist) and is sent back
// to the dashboard from anywhere else under /admin.
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, role, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/admin" replace />;
  if (!roleCanOpenPath(role, pathname)) return <Navigate to="/admin/dashboard" replace />;
  return <>{children}</>;
}

// Admins get the full trip editor; a sales login gets a read-only list of the
// trips they are selling (dates, price, seats left, share link).
function TripsRoute() {
  const { role } = useAuth();
  return role === 'sales' ? <AdminSalesTrips /> : <AdminTrips />;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, role, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) return <Navigate to={role === 'sales' ? '/admin/sales-desk' : '/admin/dashboard'} replace />;
  return <>{children}</>;
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CustomerAuthProvider>
        <ScrollToTop />
        <BrandingFavicon />
        <InstallAppBanner />
        <AccountWelcomeGate />
        <AccountUpdatesWatcher />
        <PersistentBottomNav />
        <PersistentSnow />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            {/* Customer sign-in: only exists while VITE_CUSTOMER_LOGIN=true */}
            {CUSTOMER_LOGIN_ENABLED && <Route path="/sign-in" element={<SignInPage />} />}
            {CUSTOMER_LOGIN_ENABLED && <Route path="/me" element={<MyAccountPage />} />}
            {/* Legal pages: always public (Google sign-in and customers need these links) */}
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/trips" element={<UpcomingTripsPage />} />
            <Route path="/trips/:slug" element={<TripDetailPage />} />
            <Route path="/completed-trips" element={<CompletedTripsPage />} />
            <Route path="/completed-trips/:slug" element={<AlbumPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/games" element={<GamesPage />} />
            <Route path="/play/truth-or-dare" element={<TruthOrDarePlayPage />} />
            <Route path="/play/truth-or-dare/:code" element={<TruthOrDarePlayPage />} />
            <Route path="/play/yaaru-avan" element={<YaaruAvanJoinPage />} />
            <Route path="/play/yaaru-avan/:code" element={<YaaruAvanJoinPage />} />
            <Route path="/play/dumb-charades" element={<DumbCharadesPlayPage />} />
            <Route path="/play/who-am-i" element={<WhoAmIPlayPage />} />
            <Route path="/play/twin" element={<FindMyTwinJoinPage />} />
            <Route path="/play/twin/:code" element={<FindMyTwinJoinPage />} />

            {/* Admin Routes */}
            <Route path="/admin" element={
              <AdminRoute><AdminLogin /></AdminRoute>
            } />
            <Route path="/admin/referrals" element={<ProtectedRoute><Referrals /></ProtectedRoute>} />
            <Route path="/admin/profile" element={<ProtectedRoute><SalesProfile /></ProtectedRoute>} />
            <Route path="/admin/sales-desk" element={
              <ProtectedRoute><AdminDashboard deskOnly /></ProtectedRoute>
            } />
            <Route path="/admin/dashboard" element={
              <ProtectedRoute><AdminDashboard /></ProtectedRoute>
            } />
            <Route path="/admin/trips" element={
              <ProtectedRoute><TripsRoute /></ProtectedRoute>
            } />
            <Route path="/admin/trips/:id/preview" element={
              <ProtectedRoute><TripDetailPage /></ProtectedRoute>
            } />
            <Route path="/admin/albums" element={
              <ProtectedRoute><AdminAlbums /></ProtectedRoute>
            } />
            <Route path="/admin/trip-finance" element={
              <ProtectedRoute><AdminTripFinance /></ProtectedRoute>
            } />
            <Route path="/admin/enquiries" element={
              <ProtectedRoute><AdminEnquiries /></ProtectedRoute>
            } />
            <Route path="/admin/enquiries/:id" element={
              <ProtectedRoute><AdminEnquiryDetail /></ProtectedRoute>
            } />
            <Route path="/admin/waitlist" element={
              <ProtectedRoute><AdminWaitlist /></ProtectedRoute>
            } />
            <Route path="/admin/travellers" element={
              <ProtectedRoute><AdminTravellers /></ProtectedRoute>
            } />
            <Route path="/admin/accounts" element={
              <ProtectedRoute><AdminAccounts /></ProtectedRoute>
            } />
            <Route path="/admin/change-requests" element={
              <ProtectedRoute><AdminChangeRequests /></ProtectedRoute>
            } />
            <Route path="/admin/salespeople" element={
              <ProtectedRoute><AdminSalespeople /></ProtectedRoute>
            } />
            <Route path="/admin/reports" element={
              <ProtectedRoute><AdminReports /></ProtectedRoute>
            } />
            <Route path="/admin/about" element={
              <ProtectedRoute><AdminAbout /></ProtectedRoute>
            } />
            <Route path="/admin/home" element={
              <ProtectedRoute><AdminHomePage /></ProtectedRoute>
            } />
            <Route path="/admin/trip-leaders" element={
              <ProtectedRoute><AdminTripLeaders /></ProtectedRoute>
            } />
            {/* Just Jini moved out of the admin panel into its own app at /justjini. */}
            <Route path="/admin/just-jini" element={<JustJiniRedirect />} />
            <Route path="/admin/invoice-generator" element={<JustJiniRedirect tab="invoice" />} />
            <Route path="/admin/creator-rate-calculator" element={<JustJiniRedirect tab="rate" />} />
            <Route path="/admin/travel-cards" element={
              <ProtectedRoute><AdminTravelCards /></ProtectedRoute>
            } />
            <Route path="/admin/games" element={
              <ProtectedRoute><AdminGames /></ProtectedRoute>
            } />
            <Route path="/admin/branding" element={<Navigate to="/admin/logo-studio" replace />} />
            <Route path="/admin/logo-studio" element={
              <ProtectedRoute><AdminLogoStudio /></ProtectedRoute>
            } />

            <Route path="/admin/christmas" element={
              <ProtectedRoute><AdminChristmas /></ProtectedRoute>
            } />

            {/* 404 — see pages/NotFoundPage.tsx */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        </CustomerAuthProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
