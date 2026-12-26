import { useLiveRefresh, PUBLIC_LIVE } from '../../hooks/useLiveRefresh';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
} from '@phosphor-icons/react';
import SectionTitle from '../../components/ui/SectionTitle';
import CompactRow from './CompactRow';
import Button from '../../components/ui/Button';
import { getCompletedTrips } from '../../services/api';
import type { CompletedTrip } from '../../types/types-index';
import { DEMO_COMPLETED } from '../../dev/demoData';
import { formatMonthYear, PLACEHOLDER_IMAGE } from '../../utils/utils-index';
import { thumbImgProps } from '../../utils/imageUrls';
import './home-highlights.css';

export default function CompletedTripsPreview() {
  const [trips, setTrips] = useState<CompletedTrip[]>([]);
  const [loading, setLoading] = useState(true);

  // `initial` falls back to the demo set on an error; a later quiet refresh keeps what is on screen.
  const load = (initial: boolean) =>
    getCompletedTrips()
      .then(data => setTrips(data.length > 0 ? data.slice(0, 8) : DEMO_COMPLETED.slice(0, 8)))
      .catch(() => { if (initial) setTrips(DEMO_COMPLETED.slice(0, 8)); })
      .finally(() => setLoading(false));
  const refresh = () => load(false);

  useEffect(() => { void load(true); }, []);
  // Live: albums published, hidden or edited by Admin show at once.
  useLiveRefresh(['completed_trips'], refresh, PUBLIC_LIVE);

  // Nothing published yet (or the request failed): hide the whole section
  // rather than showing an empty carousel under a heading.
  if (!loading && trips.length === 0) return null;

  return (
    // Same background as the section above, so the page reads as one.
    <section className="bg-background px-4 pt-4 pb-4 sm:px-6 lg:px-8">
      <div className="ulaa-journal max-w-[84rem] mx-auto">
        <div className="flex flex-col items-start gap-5">
          <SectionTitle
            label="Travel Journal"
            title="Memories we've made."
            subtitle="Every album tells a story of courage, friendship, and the road less traveled."
            align="left"
          />
          <Link to="/completed-trips">
            <Button variant="outline" size="md" className="group/btn">
              All Albums
              <ArrowRight size={16} className="transition-transform group-hover/btn:translate-x-1" />
            </Button>
          </Link>
        </div>

        <div className="min-w-0">
          {loading ? (
            <div className="ulaa-trip-row">{[0, 1, 2, 3].map(i => <div key={i} className="ulaa-trip animate-pulse" />)}</div>
          ) : (
            <CompactRow count={trips.length} label="albums">
              {trips.map(trip => (
                <Link key={trip.id} to={`/completed-trips/${trip.slug}`} className="ulaa-trip outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <img {...thumbImgProps(trip.cover_image || PLACEHOLDER_IMAGE)} alt="" loading="lazy" />
                  <div>
                    <h3>{trip.title}</h3>
                    <p>{formatMonthYear(trip.trip_date)}</p>
                    <p>{trip.participants} travelers</p>
                  </div>
                </Link>
              ))}
            </CompactRow>
          )}
        </div>
      </div>
    </section>
  );
}
