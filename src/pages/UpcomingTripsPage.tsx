import { useLiveRefresh, PUBLIC_LIVE } from '../hooks/useLiveRefresh';
import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Sparkle } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import TripCard from '../components/ui/TripCard';
import BrowseShell from '../components/ui/BrowseShell';
import OngoingTripsStrip from '../components/ui/OngoingTripsStrip';
import { getUpcomingTrips } from '../services/api';
import { subscribeToTable } from '../services/realtime';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { useMonthFilteredTrips } from '../hooks/useMonthFilteredTrips';
import { usePageMeta } from '../hooks/usePageMeta';
import { BOTTOM_NAV_ITEMS } from '../constants/bottomNav';
import { withBasicPricing } from '../utils/tripOptions';
import { getActivePrice, specialOfferDaysLeft } from '../utils/utils-index';
import type { UpcomingTrip } from '../types/types-index';


import { SEO_TRIPS_TITLE, SEO_TRIPS_DESCRIPTION, breadcrumbJsonLd } from '../constants/site';
import { SleighRow } from '../components/ui/Christmas';
const HERO_IMAGE = 'https://images.unsplash.com/photo-1488085061387-422e29b40080?w=1600&q=80';

// Module-level (not inline) so useMonthFilteredTrips' memoization gets a
// stable function reference across renders.
const getStartDate = (trip: UpcomingTrip) => trip.start_date;
// Coming Soon trips don't have a confirmed date yet, so they only ever show
// up under "All" — picking a specific month pill hides them, matching that
// month's pill count.
const isComingSoon = (trip: UpcomingTrip) => trip.status === 'coming_soon';

// This page is the "Upcoming" tab in the bottom nav bar (see
// constants/bottomNav.ts) — its route below is used to read that tab's
// fixed label for the "Showing N trips" line, so renaming the tab in
// constants/bottomNav.ts updates this text too.
const NAV_ROUTE = '/trips';
const NAV_LABEL = BOTTOM_NAV_ITEMS.find(i => i.to === NAV_ROUTE)?.label ?? 'Upcoming';

export default function UpcomingTripsPage() {
  const [trips, setTrips] = useState<UpcomingTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('All');
  const [showFilters, setShowFilters] = useState(false);
  // This tab's label in the bottom nav bar (e.g. "Upcoming") — admin-editable
  // in the Home Page admin, shown in front of "Showing N trips" below.

  useEffect(() => {
    getUpcomingTrips()
      .then(data => setTrips(data))
      .catch(() => setTrips([]))
      .finally(() => setLoading(false));
  }, []);

  // Remember and restore scroll position — wherever the user goes from
  // here and however they get back (trip detail's back link, bottom nav
  // tab switch, browser back), they land where they left off.
  useScrollRestoration('/trips', !loading);

  usePageMeta({ title: SEO_TRIPS_TITLE, description: SEO_TRIPS_DESCRIPTION, path: '/trips',
    jsonLd: [breadcrumbJsonLd([{name:'Home',path:'/'},{name:'Upcoming girls-only trips',path:'/trips'}])] });

  // Live publish/draft + coming-soon status — re-pulls the public list the
  // moment an admin publishes a trip, unpublishes/deletes one, or flips
  // "Coming Soon", so anyone already on this page sees it appear/disappear
  // or switch to the coming-soon layout without refreshing.
  useEffect(() => {
    const unsubscribe = subscribeToTable('upcoming_trips', () => {
      getUpcomingTrips()
        .then(data => setTrips(data))
        .catch(() => {});
    });
    return unsubscribe;
  }, []);

  // Also on the shared live feed: it reaches visitors for un-publish, sold-out and seats-left
  // changes too, which a direct row subscription cannot (see services/realtime.ts).
  useLiveRefresh(['upcoming_trips', 'waitlist'], () => getUpcomingTrips().then(data => setTrips(data)), PUBLIC_LIVE);

  const { filtered, monthCounts } = useMonthFilteredTrips(trips, search, month, getStartDate, isComingSoon);

  // Trips with a named special offer live right now (e.g. "Diwali
  // Dhamaka") — drives the banner strip below. Recomputed only when the
  // trip list changes, not on every render, since "today" only actually
  // changes once a day.
  const activeSpecialOfferTrips = useMemo(
    () => trips.filter(trip => { const pt = withBasicPricing(trip); return getActivePrice(pt.price, pt.early_bird_price, pt.early_bird_deadline, pt.special_offer_price, pt.special_offer_date, pt.special_offer_end_date).isSpecialOffer; }),
    [trips]
  );

  return (
    <Layout>
      <BrowseShell
        hero={{
          image: HERO_IMAGE,
          imageAlt: 'Upcoming Trips',
          flat: true,
          label: 'Plan Your Journey',
          title: 'Upcoming Trips',
          subtitle: 'Curated girls-only trips, in India and beyond.',
        }}
        beforeFilters={<OngoingTripsStrip className="pt-6" />}
        filters={{
          search,
          onSearchChange: setSearch,
          month,
          onMonthChange: setMonth,
          monthCounts,
          showFilters,
          onToggleFilters: () => setShowFilters(!showFilters),
        }}
        afterFilters={
          // Live special offer(s) — only rendered when at least one trip has
          // a flash offer live right now; disappears on its own once the
          // offer's end date passes.
          <>
          {activeSpecialOfferTrips.length > 0 && (
            <div className="px-4 sm:px-6 lg:px-8 pt-6">
              <div className="max-w-[84rem] mx-auto">
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="bg-gradient-to-r from-primary-dark to-primary rounded-lg px-4 sm:px-6 py-4 flex flex-wrap items-center gap-3"
                >
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/15 text-white shrink-0">
                    <Sparkle size={18} weight="fill" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-button font-bold text-sm sm:text-base leading-tight">
                      {activeSpecialOfferTrips.length === 1
                        ? (() => {
                            const t = activeSpecialOfferTrips[0];
                            const daysLeft = specialOfferDaysLeft(t.special_offer_date!, t.special_offer_end_date);
                            return `${t.special_offer_name} - ${daysLeft <= 1 ? 'ends today!' : `ends in ${daysLeft} days!`}`;
                          })()
                        : `${activeSpecialOfferTrips.length} special offers live now!`}
                    </p>
                    <p className="text-white/80 text-xs sm:text-sm mt-0.5">
                      {activeSpecialOfferTrips.length === 1
                        ? 'Grab this trip at the offer price before it\'s gone.'
                        : activeSpecialOfferTrips.map(t => t.special_offer_name).join(' · ')}
                    </p>
                  </div>
                  {activeSpecialOfferTrips.length === 1 && (
                    <Link
                      to={`/trips/${activeSpecialOfferTrips[0].slug}`}
                      className="shrink-0 bg-white text-primary-dark font-button font-semibold text-xs sm:text-sm px-4 py-2 rounded-md hover:bg-white/90 transition-colors"
                    >
                      View Trip
                    </Link>
                  )}
                </motion.div>
              </div>
            </div>
          )}
          {!loading && (
            <div className="px-4 sm:px-6 lg:px-8 pt-4">
              <SleighRow trips={filtered} align="left" className="-mb-2 md:-mb-4" />
            </div>
          )}
          </>
        }
        loading={loading}
        skeletonType="trip"
        items={trips}
        filteredItems={filtered}
        emptyState={{ title: 'No upcoming trips yet.', message: 'Check back soon - new adventures are on the way.' }}
        noResultsState={{ title: 'No trips found.', message: 'Try adjusting your search or filters.' }}
        hasActiveFilters={search !== '' || month !== 'All'}
        onClearFilters={() => { setSearch(''); setMonth('All'); }}
        countLabel={NAV_LABEL}
        countNoun="trip"
        itemKey={trip => trip.id}
        align="left"
        renderItem={(trip, i) => <TripCard trip={trip} index={i} />}
      />
    </Layout>
  );
}
