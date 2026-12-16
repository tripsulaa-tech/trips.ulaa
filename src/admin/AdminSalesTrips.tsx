import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Eye,
  LinkSimple,
  WhatsappLogo,
  CalendarBlank,
  MapPin,
  Armchair,
} from '@phosphor-icons/react';
import AdminLayout from './AdminLayout';
import Button from '../components/ui/Button';
import LoadErrorState from '../components/ui/LoadErrorState';
import { useToast } from '../components/ui/useToast';
import { useTripsData } from './trips/useTripsData';
import { SITE_ORIGIN } from '../constants/site';
import { formatPrice, formatDateRange, getActivePrice } from '../utils/utils-index';
import type { UpcomingTrip } from '../types/types-index';

/** Upcoming Trips as a sales login sees it: read-only. Everything the person
 *  selling a trip needs to quote it (dates, the price that applies today,
 *  seats left) plus one-tap ways to share it. Adding, editing, publishing and
 *  deleting trips stays with the admins (AdminTrips). */

function tripUrl(trip: UpcomingTrip) {
  return `${SITE_ORIGIN}/trips/${trip.slug}`;
}

function seatsLeft(trip: UpcomingTrip) {
  const total = trip.total_seats || 0;
  const taken = trip.seats_booked || 0;
  const held = trip.waitlist_reserved || 0;
  return Math.max(0, total - taken - held);
}

export default function AdminSalesTrips() {
  const toast = useToast();
  const { trips, loading, loadError, retry } = useTripsData();

  // Only trips that can be sold: live or coming soon, and not already over.
  const sellable = useMemo(() => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return trips
      .filter(t => (t.status === 'published' || t.status === 'coming_soon') && t.end_date >= todayStr)
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
  }, [trips]);

  const copyLink = async (trip: UpcomingTrip) => {
    try {
      await navigator.clipboard.writeText(tripUrl(trip));
      toast.success('Trip link copied.');
    } catch {
      toast.error("Couldn't copy the link. Please copy it from the trip page instead.");
    }
  };

  const whatsappShareUrl = (trip: UpcomingTrip) => {
    const text = `${trip.title} · ${formatDateRange(trip.start_date, trip.end_date)}\n${tripUrl(trip)}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  return (
    <AdminLayout
      title="Upcoming Trips"
      subtitle="The trips you're selling: dates, today's price and seats left."
      scrollRestorationReady={!loading}
    >
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
          {[0, 1, 2].map(i => (
            <div key={i} className="bg-white rounded-lg shadow-card p-4 flex gap-4">
              <div className="w-24 h-24 rounded-md bg-background-warm animate-pulse shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <div className="h-4 w-3/4 bg-background-warm rounded animate-pulse" />
                <div className="h-3 w-1/2 bg-background-warm rounded animate-pulse" />
                <div className="h-3 w-2/3 bg-background-warm rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : loadError ? (
        <LoadErrorState what="the trips" onRetry={retry} />
      ) : sellable.length === 0 ? (
        <div className="bg-white rounded-lg shadow-card p-8 text-center">
          <p className="font-display text-xl text-dark">No trips open for booking right now.</p>
          <p className="text-sm text-dark-muted mt-1">New trips show up here as soon as they're published.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
          {sellable.map(trip => {
            const { activePrice, isEarlyBird, isSpecialOffer } = getActivePrice(
              trip.price,
              trip.early_bird_price,
              trip.early_bird_deadline,
              trip.special_offer_price,
              trip.special_offer_date,
              trip.special_offer_end_date,
              trip.early_bird_seats,
              trip.early_bird_seats_taken,
            );
            const left = seatsLeft(trip);
            const comingSoon = trip.status === 'coming_soon';
            return (
              <li key={trip.id} className="bg-white rounded-lg shadow-card p-3 sm:p-4 flex flex-col gap-3">
                <div className="flex gap-3 sm:gap-4">
                  <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-md overflow-hidden bg-background-warm shrink-0">
                    {trip.cover_image && (
                      <img src={trip.cover_image} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base sm:text-lg font-bold text-dark leading-snug">{trip.title}</h3>
                      {comingSoon && (
                        <span className="shrink-0 text-2xs font-semibold px-2 py-0.5 rounded-md bg-secondary/15 text-secondary whitespace-nowrap">
                          Coming soon
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm text-dark-muted">
                      <MapPin size={14} className="shrink-0" aria-hidden="true" />
                      <span className="truncate">{trip.destination}</span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs sm:text-sm text-dark-muted">
                      <CalendarBlank size={14} className="shrink-0" aria-hidden="true" />
                      <span>{formatDateRange(trip.start_date, trip.end_date)}{trip.duration ? ` · ${trip.duration}` : ''}</span>
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                      {activePrice ? (
                        <p className="text-sm sm:text-base font-semibold text-dark">
                          {formatPrice(activePrice)}
                          {(isEarlyBird || isSpecialOffer) && (
                            <span className="ml-1.5 text-2xs font-semibold uppercase tracking-wide text-primary">
                              {isSpecialOffer ? 'Special offer' : 'Early bird'}
                            </span>
                          )}
                        </p>
                      ) : (
                        <p className="text-sm text-dark-muted">Price not set</p>
                      )}
                      <p className="flex items-center gap-1.5 text-xs sm:text-sm text-dark-muted">
                        <Armchair size={14} className="shrink-0" aria-hidden="true" />
                        {left === 0 ? 'Sold out' : `${left} of ${trip.total_seats} seats left`}
                      </p>
                    </div>
                    {trip.price && activePrice && activePrice !== trip.price && (
                      <p className="mt-0.5 text-xs text-dark-muted">Regular price {formatPrice(trip.price)}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link to={`/admin/trips/${trip.id}/preview`}>
                    <Button variant="outline" size="sm">
                      <Eye size={16} aria-hidden="true" /> Preview
                    </Button>
                  </Link>
                  <Button variant="outline" size="sm" onClick={() => copyLink(trip)}>
                    <LinkSimple size={16} aria-hidden="true" /> Copy link
                  </Button>
                  <a href={whatsappShareUrl(trip)} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      <WhatsappLogo size={16} aria-hidden="true" /> Share
                    </Button>
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AdminLayout>
  );
}
