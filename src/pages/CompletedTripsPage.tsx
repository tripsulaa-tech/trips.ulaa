import { useLiveRefresh, PUBLIC_LIVE } from '../hooks/useLiveRefresh';
import { useState, useEffect, useMemo } from 'react';
import Layout from '../components/layout/Layout';
import { DEMO_COMPLETED } from '../dev/demoData';
import SectionTitle from '../components/ui/SectionTitle';
import AlbumCard from '../components/ui/AlbumCard';
import BrowseShell from '../components/ui/BrowseShell';
import { getCompletedTrips, getSiteContent } from '../services/api';
import { subscribeToTable } from '../services/realtime';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { useMonthFilteredTrips } from '../hooks/useMonthFilteredTrips';
import { usePageMeta } from '../hooks/usePageMeta';
import { DEFAULT_ABOUT, mergeWithDefaults } from '../constants/about';
import { BOTTOM_NAV_ITEMS } from '../constants/bottomNav';
import type { CompletedTrip, AboutContent } from '../types/types-index';

import { pageTitle } from '../constants/site';
const HERO_IMAGE = 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=1600&q=80';

// This page is the "Journey" tab in the bottom nav bar (see
// constants/bottomNav.ts) — its route below is used to pull that tab's
// admin-editable label for the "Showing N albums" line, so renaming the
// tab (e.g. via the Home Page admin) updates this text automatically too.
const NAV_ROUTE = '/completed-trips';
const NAV_LABEL = BOTTOM_NAV_ITEMS.find(i => i.to === NAV_ROUTE)?.label ?? 'Journey';

// Module-level (not inline) so useMonthFilteredTrips' memoization gets a
// stable function reference across renders.
const getTripDate = (trip: CompletedTrip) => trip.trip_date;

export default function CompletedTripsPage() {
  const [trips, setTrips] = useState<CompletedTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('All');
  const [showFilters, setShowFilters] = useState(false);
  // Stat labels only (e.g. "Girls travelled") — admin-editable in the About
  // page's Statistics section, and shared here so both pages always match.
  // The numbers themselves stay derived live from real trips below.
  const [statLabels, setStatLabels] = useState<AboutContent['stats']>(DEFAULT_ABOUT.stats);
  // This tab's label in the bottom nav bar (e.g. "Journey") — admin-editable
  // in the Home Page admin, shown in front of "Showing N albums" below.

  useEffect(() => {
    getCompletedTrips()
      .then(data => setTrips(data.length > 0 ? data : DEMO_COMPLETED))
      .catch(() => setTrips(DEMO_COMPLETED))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    getSiteContent<Partial<AboutContent>>('about')
      .then(data => setStatLabels(mergeWithDefaults(data).stats))
      .catch(() => {});
  }, []);

  // Live stat labels — the instant an admin renames a stat in AdminAbout's
  // Statistics section, re-pull it so this page's stats strip updates
  // without a refresh (matches the live publish/draft subscription below).
  useEffect(() => {
    const unsubscribe = subscribeToTable(
      'site_content',
      () => {
        getSiteContent<Partial<AboutContent>>('about')
          .then(data => setStatLabels(mergeWithDefaults(data).stats))
          .catch(() => {});
      },
      'key=eq.about'
    );
    return unsubscribe;
  }, []);

  // Remember and restore scroll position — wherever the user goes from
  // here and however they get back (album page's back link, bottom nav
  // tab switch, browser back), they land where they left off.
  useScrollRestoration('/completed-trips', !loading);

  usePageMeta({
    title: pageTitle('Completed Trips'),
    description: 'Relive past Ulaa adventures - photo albums and stories from our girls-only trips across India.',
    path: '/completed-trips',
  });

  // Live publish/draft status — when the admin publishes a new album (or
  // unpublishes/deletes one) while someone is already sitting on this page,
  // re-pull the public list so it appears/disappears without needing a
  // refresh. Re-fetching (rather than patching the changed row locally)
  // keeps this in sync with the same is_published filter the server
  // enforces, instead of trying to duplicate that logic client-side.
  useEffect(() => {
    const unsubscribe = subscribeToTable('completed_trips', () => {
      getCompletedTrips()
        .then(data => setTrips(data.length > 0 ? data : DEMO_COMPLETED))
        .catch(() => {});
    });
    return unsubscribe;
  }, []);

  // Also on the shared live feed: it reaches visitors when an album is hidden again or its details
  // change, which a direct row subscription cannot (see services/realtime.ts). Like counts alone
  // do not fire it.
  useLiveRefresh(
    ['completed_trips', 'site_content'],
    () => Promise.all([
      getCompletedTrips().then(data => setTrips(data.length > 0 ? data : DEMO_COMPLETED)),
      getSiteContent<Partial<AboutContent>>('about').then(data => setStatLabels(mergeWithDefaults(data).stats)),
    ]),
    PUBLIC_LIVE,
  );

  const { filtered, monthCounts } = useMonthFilteredTrips(trips, search, month, getTripDate);

  // Derived live from the fetched trips — no more hardcoded numbers.
  const stats = useMemo(() => {
    const tripsCompleted = trips.length;
    const womenTraveled = trips.reduce((sum, t) => sum + (t.participants || 0), 0);
    const destinations = new Set(
      trips.flatMap(t => t.destination.split(',').map(d => d.trim().toLowerCase()))
    ).size;
    return [
      { value: `${womenTraveled}+`, label: statLabels.girls_travelled_label },
      { value: `${tripsCompleted}+`, label: statLabels.trips_completed_label },
      { value: `${destinations}+`, label: statLabels.destinations_label },
    ];
  }, [trips, statLabels]);

  return (
    <Layout>
      <BrowseShell
        hero={{
          image: HERO_IMAGE,
          imageAlt: 'Completed Trips',
          flat: true,
          label: 'Travel Journal',
          title: 'Our Travel Albums',
          subtitle: 'Every trip is a story. Browse through our collection of beautiful memories.',
        }}
        filters={{
          search,
          onSearchChange: setSearch,
          month,
          onMonthChange: setMonth,
          monthCounts,
          showFilters,
          onToggleFilters: () => setShowFilters(!showFilters),
        }}
        introFirst
        beforeFilters={
          <>
            {/* Stats */}
            <div className="bg-white border-b border-background-warm py-8 px-4 sm:px-6 lg:px-8">
              <div className="max-w-[84rem] mx-auto grid grid-cols-3 gap-6 text-center">
                {stats.map(({ value, label }) => (
                  <div key={label}>
                    <p className="font-display text-3xl md:text-4xl font-bold text-primary">
                      {loading ? '-' : value}
                    </p>
                    <p className="text-dark-muted text-sm md:text-base mt-1">{label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Albums intro */}
            <div className="relative isolate px-6 lg:px-8 pt-6 md:pt-16">
              <div className="max-w-[84rem] mx-auto">
                <div className="mb-4 md:mb-6 flex justify-center">
                  <SectionTitle
                    label="Our Stories"
                    title="Adventures we've lived."
                    subtitle="Click on any album to relive the journey through photos and stories."
                    align="center"
                  />
                </div>
              </div>
            </div>
          </>
        }
        loading={loading}
        skeletonType="album"
        items={trips}
        filteredItems={filtered}
        emptyState={{ title: 'No completed trips yet.', message: 'Check back soon - our first album is on the way.' }}
        noResultsState={{ title: 'No albums found.', message: 'Try adjusting your search or filters.' }}
        hasActiveFilters={search !== '' || month !== 'All'}
        onClearFilters={() => { setSearch(''); setMonth('All'); }}
        countLabel={NAV_LABEL}
        countNoun="album"
        itemKey={trip => trip.id}
        renderItem={(trip, i) => <AlbumCard trip={trip} index={i} />}
      />
    </Layout>
  );
}
