import { Link } from 'react-router-dom';
import { MapPin, ArrowRight } from '@phosphor-icons/react';
import { useOngoingTrips } from '../../hooks/useOngoingTrips';
import { tripPhase } from '../../utils/tripPhase';
import { formatDestinationDotsCompact, PLACEHOLDER_IMAGE } from '../../utils/utils-index';
import TripPhaseBadge from './TripPhaseBadge';

/**
 * "On the road right now": trips that have left and are still running. They no longer show in the
 * upcoming list (nothing to book), but would otherwise vanish from the site until they are archived.
 * Renders nothing when no trip is running.
 */
export default function OngoingTripsStrip({ className = '' }: { className?: string }) {
  const trips = useOngoingTrips();
  // Re-checked on every render, so a trip that ended while the page was open drops out.
  const running = trips.filter(t => tripPhase(t).phase === 'live');
  if (running.length === 0) return null;

  return (
    <section aria-label="Trips on the road right now" className={`px-4 sm:px-6 lg:px-8 ${className}`}>
      <div className="max-w-[84rem] mx-auto rounded-2xl border border-success-border bg-success-bg/60 p-4 sm:p-5">
        <p className="font-display text-lg sm:text-xl font-bold text-dark">On the road right now</p>
        <p className="mt-0.5 text-body text-dark-muted">Our girls are out there living it. The next adventure could be yours.</p>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {running.map(trip => (
            <Link
              key={trip.id}
              to={`/trips/${trip.slug}`}
              className="group flex items-center gap-3 rounded-lg bg-white p-3 shadow-warm transition-shadow hover:shadow-warm-lg"
            >
              <img
                src={trip.cover_image || PLACEHOLDER_IMAGE}
                alt={`${trip.destination} girls-only trip`}
                loading="lazy"
                decoding="async"
                className="h-16 w-16 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <TripPhaseBadge phase={tripPhase(trip)} />
                <p className="mt-1 truncate font-display text-base font-bold text-dark">{trip.title}</p>
                <p className="flex items-center gap-1 truncate text-xs text-dark-muted">
                  <MapPin size={12} className="shrink-0 text-contact-location" aria-hidden="true" />
                  <span className="truncate">{formatDestinationDotsCompact(trip.destination)}</span>
                </p>
              </div>
              <ArrowRight size={16} className="shrink-0 text-primary transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
