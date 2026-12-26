import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import OngoingTripsStrip from '../../components/ui/OngoingTripsStrip';
import SectionTitle from '../../components/ui/SectionTitle';
import Button from '../../components/ui/Button';
import TripCard from '../../components/ui/TripCard';
import { SkeletonGrid } from '../../components/ui/Skeletons';
import PagedCarousel from '../../components/ui/PagedCarousel';
import { useResponsiveItemsPerView } from '../../components/ui/useResponsiveItemsPerView';
import { useLiveRefresh, PUBLIC_LIVE } from '../../hooks/useLiveRefresh';
import { getUpcomingTrips } from '../../services/api';
import { subscribeToTable } from '../../services/realtime';
import type { UpcomingTrip } from '../../types/types-index';

export default function UpcomingTripsPreview() {
  const [trips, setTrips] = useState<UpcomingTrip[]>([]);
  const [loading, setLoading] = useState(true);

  // 1 on phones (auto-sliding carousel); wider screens show the cards in a row.
  const isMobile = useResponsiveItemsPerView({ base: 1, md: 2 }) === 1;

  const loadTrips = () => getUpcomingTrips().then(setTrips);

  useEffect(() => {
    loadTrips().catch(() => {}).finally(() => setLoading(false));
    return subscribeToTable('upcoming_trips', () => { loadTrips().catch(() => {}); });
  }, []);
  useLiveRefresh(['upcoming_trips', 'waitlist'], loadTrips, PUBLIC_LIVE);

  return (
    <section className="bg-background px-4 pt-6 pb-8 sm:px-6 lg:px-8">
      <div className="max-w-[84rem] mx-auto">
        {/* Trips that have left and are still running (empty when none). The strip has its own side padding. */}
        <OngoingTripsStrip className="-mx-4 sm:-mx-6 lg:-mx-8 mb-6" />
        {/* Heading on the left with All Trips opposite, the trip cards below. */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-6 sm:mb-8">
          <SectionTitle
            label="What's Coming"
            title="Upcoming adventures."
            subtitle="Curated girls-only trips, in India and beyond."
            align="left"
          />
          <Link to="/trips" className="shrink-0">
            <Button variant="outline" size="md" className="group/btn">
              All Trips
              <ArrowRight size={16} className="transition-transform group-hover/btn:translate-x-1" />
            </Button>
          </Link>
        </div>

        {loading ? (
          <SkeletonGrid count={3} type="trip" />
        ) : trips.length === 0 ? (
          <p className="py-8 text-center text-dark-muted">No upcoming trips yet.</p>
        ) : isMobile ? (
          <PagedCarousel
            items={trips.slice(0, 3)}
            itemsPerView={1}
            autoPlayMs={4500}
            autoHeight
            keyExtractor={trip => trip.id}
            renderItem={(trip, i) => <TripCard trip={trip} index={i} compact />}
          />
        ) : (
          <div className="flex flex-wrap justify-start gap-6 md:gap-8">
            {trips.slice(0, 3).map((trip, i) => (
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
