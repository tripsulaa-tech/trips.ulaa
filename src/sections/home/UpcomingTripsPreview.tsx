import { useLiveRefresh, PUBLIC_LIVE } from '../../hooks/useLiveRefresh';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
} from '@phosphor-icons/react';
import SectionTitle from '../../components/ui/SectionTitle';
import TripCard from '../../components/ui/TripCard';
import OngoingTripsStrip from '../../components/ui/OngoingTripsStrip';
import { SkeletonGrid } from '../../components/ui/Skeletons';
import Button from '../../components/ui/Button';
import PagedCarousel from '../../components/ui/PagedCarousel';
import { useResponsiveItemsPerView } from '../../components/ui/useResponsiveItemsPerView';
import { getUpcomingTrips } from '../../services/api';
import { subscribeToTable } from '../../services/realtime';
import type { UpcomingTrip } from '../../types/types-index';
import { SleighRow } from '../../components/ui/Christmas';

export default function UpcomingTripsPreview() {
  const [trips, setTrips] = useState<UpcomingTrip[]>([]);
  const [loading, setLoading] = useState(true);
  // 1 on phones (< 768px) -> the same paged carousel Completed Trips uses, auto-sliding; 2+ -> the grid.
  const isMobile = useResponsiveItemsPerView({ base: 1, md: 2 }) === 1;

  useEffect(() => {
    getUpcomingTrips()
      .then(data => setTrips(data.slice(0, 3)))
      .catch(() => setTrips([]))
      .finally(() => setLoading(false));
  }, []);

  // Live updates — the instant an admin edits, publishes, or reorders an
  // upcoming trip (including card details like feature-tag icons), re-pull
  // this preview so anyone already on the homepage sees the change without
  // needing to refresh.
  useEffect(() => {
    const unsubscribe = subscribeToTable('upcoming_trips', () => {
      getUpcomingTrips()
        .then(data => setTrips(data.slice(0, 3)))
        .catch(() => {});
    });
    return unsubscribe;
  }, []);

  // Also on the shared live feed: it reaches visitors for un-publish / sold-out / seat changes too,
  // which a direct row subscription cannot (see services/realtime.ts).
  useLiveRefresh(['upcoming_trips', 'waitlist'], () => getUpcomingTrips().then(data => setTrips(data.slice(0, 3))), PUBLIC_LIVE);

  return (
    <section className="pt-12 pb-6 sm:pt-24 sm:pb-12 px-4 sm:px-6 lg:px-8 bg-background">
      <div className="max-w-[84rem] mx-auto">
        {/* Trips that have left and are still running (empty when none). The strip has its own side padding, so cancel the section's. */}
        <OngoingTripsStrip className="-mx-4 sm:-mx-6 lg:-mx-8 mb-8 sm:mb-12" />
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-8 sm:mb-12">
          <SectionTitle
            label="What's Coming"
            title="Upcoming adventures."
            subtitle="Curated trips to India's most stunning hidden destinations."
            align="left"
          />
          <Link to="/trips" className="shrink-0">
            <Button variant="outline" size="md" className="group/btn">
              All Trips
              <ArrowRight size={16} className="transition-transform group-hover/btn:translate-x-1" />
            </Button>
          </Link>
        </div>

        {!loading && <SleighRow trips={trips} align="left" className="-mb-[3px] md:mb-0" />}

        {loading ? (
          <SkeletonGrid count={3} type="trip" />
        ) : trips.length === 0 ? (
          <div className="text-center py-16">
            <p className="font-display text-xl text-dark-muted">No upcoming trips yet.</p>
            <p className="text-sm text-dark-muted mt-2">New adventures are being planned - check back soon.</p>
          </div>
        ) : isMobile ? (
          // Same arrows-and-dots carousel as the Completed Trips section, one
          // card per page, sliding on its own until the visitor touches it.
          <PagedCarousel
            items={trips}
            itemsPerView={1}
            autoPlayMs={4500}
            autoHeight
            keyExtractor={trip => trip.id}
            renderItem={(trip, i) => <TripCard trip={trip} index={i} compact />}
          />
        ) : (
          <div className="flex flex-wrap justify-start gap-6 md:gap-8">
            {trips.map((trip, i) => (
              <div key={trip.id} className="grid grid-cols-1 min-w-0 w-full md:w-[calc(50%-1rem)] lg:w-[360px]">
                <TripCard trip={trip} index={i} compact />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
