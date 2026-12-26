import { supabase } from '../services/supabase';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FilePdf,
  UserPlus,
  ShareNetwork,
  WhatsappLogo,
  CalendarBlank,
  MapPin,
  Armchair,
} from '@phosphor-icons/react';
import AdminLayout from './AdminLayout';
import Button from '../components/ui/Button';
import AddFab from '../components/ui/AddFab';
import LoadErrorState from '../components/ui/LoadErrorState';
import { useToast } from '../components/ui/useToast';
import { useTripsData } from './trips/useTripsData';
import { SITE_ORIGIN } from '../constants/site';
import { formatPrice, formatDate, formatDateRange, getActivePrice } from '../utils/utils-index';
import { DEFAULT_CANCELLATION_POLICY } from '../constants/cancellationPolicy';
import { canShareItineraryPdf, downloadTripItineraryPdf, shareTripItineraryPdf } from '../utils/tripItineraryPdf';
import type { UpcomingTrip } from '../types/types-index';

/** Upcoming Trips as a sales login sees it: read-only. Everything the person
 *  selling a trip needs to quote it (dates, the price that applies today,
 *  seats left) plus one-tap ways to share it. Adding, editing, publishing and
 *  deleting trips stays with the admins (AdminTrips). */

function tripUrl(trip: UpcomingTrip, code: string) {
  return `${SITE_ORIGIN}/trips/${trip.slug}?ref=${encodeURIComponent(code)}`;
}

function seatsLeft(trip: UpcomingTrip) {
  const total = trip.total_seats || 0;
  const taken = trip.seats_booked || 0;
  const held = trip.waitlist_reserved || 0;
  return Math.max(0, total - taken - held);
}

/** When the balance is due, from the same per-trip setting the customer sees
 *  on the trip page and itinerary PDF. */
function balanceDue(trip: UpcomingTrip, price: number | null | undefined) {
  const days = trip.cancellation_policy?.payment_due_days ?? DEFAULT_CANCELLATION_POLICY.payment_due_days;
  const [y, m, d] = trip.start_date.slice(0, 10).split('-').map(Number);
  const due = new Date(y, m - 1, d - days);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (due <= today) {
    // Close to the trip the usual due date has passed. With an advance, the customer still
    // reserves with just the advance (same wording as the trip page), so don't say "full payment".
    const advance = trip.advance_amount;
    return advance && price && price > advance
      ? `Remaining ${formatPrice(price - advance)} payable before the trip`
      : 'Full payment due at booking';
  }
  const iso = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
  return `Balance due by ${formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

function shareMessage(trip: UpcomingTrip, price: number | null | undefined, code: string) {
  const soldOut = seatsLeft(trip) === 0;
  return [
    `*${trip.title}*`,
    trip.destination,
    `${formatDateRange(trip.start_date, trip.end_date)}${trip.duration ? ` · ${trip.duration}` : ''}`,
    price ? `${formatPrice(price)} per person` : null,
    soldOut ? 'Sold out - join the waitlist' : null,
    !soldOut && trip.advance_amount ? `Book with ${formatPrice(trip.advance_amount)} advance` : null,
    !soldOut ? balanceDue(trip, price) : null,
    '',
    tripUrl(trip, code),
  ].filter(line => line !== null).join('\n');
}

export default function AdminSalesTrips() {
  const toast = useToast();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  // Open enquiries per trip, and how many of them this salesperson is handling.
  const [pipeline, setPipeline] = useState<Record<string, { open: number; mine: number }>>({});
  const loadPipeline = async () => {
    const { data } = await supabase.from('sales_enquiries').select('id, trip_id')
      .in('journey_stage', ['new_enquiry', 'contacted']).is('cancelled_at', null).limit(1000);
    const rows = (data ?? []) as { id: string; trip_id: string | null }[];
    if (!rows.length) { setPipeline({}); return; }
    const { data: own } = await supabase.rpc('enquiry_ownership', { p_ids: rows.map(r => r.id) });
    const mine = new Set(((own ?? []) as { id: string; mine: boolean }[]).filter(o => o.mine).map(o => o.id));
    const next: Record<string, { open: number; mine: number }> = {};
    for (const r of rows) {
      if (!r.trip_id) continue;
      const t = (next[r.trip_id] ??= { open: 0, mine: 0 });
      t.open += 1;
      if (mine.has(r.id)) t.mine += 1;
    }
    setPipeline(next);
  };
  // eslint-disable-next-line react-hooks/set-state-in-effect -- first read of the pipeline counts; state is set after the awaited fetches
  useEffect(() => { void loadPipeline().catch(() => undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Live: new leads, claims and status changes by anyone update the counts at once.
  useLiveRefresh(['enquiries', 'referrals'], loadPipeline);
  useEffect(() => {
    supabase.rpc('my_referral_code').then(({ data }) => { if (data) setCode(data); });
  }, []);
  const { trips, loading, loadError, retry } = useTripsData();

  const [pdfTripId, setPdfTripId] = useState<string | null>(null);

  // Only trips that can be sold: live or coming soon, and not already over.
  const sellable = useMemo(() => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return trips
      .filter(t => (t.status === 'published' || t.status === 'coming_soon') && t.end_date >= todayStr)
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
  }, [trips]);

  // An empty trip id opens the form with no trip chosen.
  const addEnquiry = (tripId: string) => navigate('/admin/enquiries', { state: { addForTrip: tripId } });

  // Opens the device's share menu; browsers without one copy the message instead.
  const shareTrip = async (trip: UpcomingTrip, price: number | null | undefined) => {
    const text = shareMessage(trip, price, code);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: trip.title, text });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return; // menu closed
        console.error(err);
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Trip details and link copied.');
    } catch {
      toast.error("Couldn't share the trip. Please try again.");
    }
  };

  // Phones get the share sheet; elsewhere (or if sharing is refused) the PDF downloads.
  const sendItinerary = async (trip: UpcomingTrip) => {
    setPdfTripId(trip.id);
    try {
      if (canShareItineraryPdf()) {
        try {
          await shareTripItineraryPdf(trip);
          return;
        } catch (err) {
          console.error(err);
        }
      }
      await downloadTripItineraryPdf(trip);
    } catch (err) {
      console.error(err);
      toast.error("Couldn't create the itinerary PDF. Please try again.");
    } finally {
      setPdfTripId(null);
    }
  };

  return (
    <AdminLayout
      title="Upcoming Trips"
      subtitle="The trips you're selling: dates, today's price and seats left."
      scrollRestorationReady={!loading}
    >
      {!loading && !code && <p className="mb-3 text-sm">Sharing requires an active referral code. Check Referrals &amp; earnings.</p>}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
          {[0, 1, 2].map(i => (
            <div key={i} className="bg-white rounded-lg shadow-card p-4 flex gap-4">
              <div className="w-24 h-24 rounded-md bg-background-warm animate-pulse shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <div className="h-4 w-3/4 bg-background-warm rounded-md animate-pulse" />
                <div className="h-3 w-1/2 bg-background-warm rounded-md animate-pulse" />
                <div className="h-3 w-2/3 bg-background-warm rounded-md animate-pulse" />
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
        <ul className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3 sm:gap-4 pb-16 sm:pb-0">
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
                {/* Title on the left, seats badge at the right end. */}
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 font-display text-base sm:text-lg font-bold text-dark leading-snug">{trip.title}</h3>
                  <div className="shrink-0 flex items-center gap-1.5">
                    {comingSoon && (
                      <span className="text-2xs font-semibold px-2 py-0.5 rounded-md bg-warning-bg text-warning-fg whitespace-nowrap">
                        Coming soon
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary whitespace-nowrap">
                      <Armchair size={14} aria-hidden="true" />
                      {left === 0 ? 'Sold out' : `${left}/${trip.total_seats} left`}
                    </span>
                  </div>
                </div>

                <div className="flex gap-3 sm:gap-4">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-md overflow-hidden bg-background-warm shrink-0">
                    {trip.cover_image && (
                      <img src={trip.cover_image} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col items-start justify-center gap-2">
                    {activePrice ? (
                      <p className="text-base font-semibold text-dark">
                        {formatPrice(activePrice)}
                        {(isEarlyBird || isSpecialOffer) && (
                          <span className="ml-1.5 text-2xs font-semibold uppercase tracking-wide text-primary">
                            {isSpecialOffer ? 'Special offer' : 'Early bird'}
                          </span>
                        )}
                        {trip.price && activePrice !== trip.price && (
                          <span className="ml-1.5 text-xs font-normal text-dark-muted line-through">{formatPrice(trip.price)}</span>
                        )}
                      </p>
                    ) : (
                      <p className="text-sm text-dark-muted">Price not set</p>
                    )}
                    {!!pipeline[trip.id]?.open && (
                      <button type="button" onClick={() => navigate(`/admin/enquiries?trip=${trip.id}`)}
                        className="relative after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-[''] rounded-md bg-background-warm px-2 py-1 text-2xs font-button font-semibold text-dark hover:bg-primary/10 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center">
                        {pipeline[trip.id].open} open enquiries · {pipeline[trip.id].mine} yours ›
                      </button>
                    )}
                  </div>
                </div>

                {/* Location, then dates, below the photo at full card width. */}
                <div className="space-y-1 text-xs sm:text-sm text-dark-muted">
                  <p className="flex items-center gap-1.5">
                    <MapPin size={16} className="shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{trip.destination}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <CalendarBlank size={16} className="shrink-0 text-primary" aria-hidden="true" />
                    <span>{formatDateRange(trip.start_date, trip.end_date)}{trip.duration ? ` · ${trip.duration}` : ''}</span>
                  </p>
                </div>

                <div className="space-y-1.5">
                  {!!trip.total_seats && (
                    <div className="h-1.5 rounded-full bg-background-warm overflow-hidden" aria-hidden="true">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, 100 - (left / trip.total_seats) * 100)}%` }} />
                    </div>
                  )}
                  <p className="text-xs text-dark-muted">
                    {trip.advance_amount ? `Book with ${formatPrice(trip.advance_amount)} · ` : ''}{balanceDue(trip, activePrice)}
                  </p>
                </div>

                {/* Quiet icon + label actions split by thin lines. Add enquiry is the floating button on phones, so it shows here from sm up. */}
                <div className="flex items-center border-t border-background-warm pt-2">
                  <a
                    href={code ? `https://wa.me/?text=${encodeURIComponent(shareMessage(trip, activePrice, code))}` : undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-auto"
                  >
                    <Button variant="ghost" size="sm" disabled={!code} className="!flex-auto !px-1.5 !gap-1.5 !text-primary whitespace-nowrap !rounded-none">
                      <WhatsappLogo size={20} aria-hidden="true" /> WhatsApp
                    </Button>
                  </a>
                  <span className="w-px h-5 shrink-0 bg-dark/15" aria-hidden="true" />
                  <Button variant="ghost" size="sm" className="!flex-auto !px-1.5 !gap-1.5 !text-primary whitespace-nowrap !rounded-none" disabled={!code} onClick={() => void shareTrip(trip, activePrice)} title="Share this trip with your referral link">
                    <ShareNetwork size={20} aria-hidden="true" /> Share
                  </Button>
                  <span className="w-px h-5 shrink-0 bg-dark/15" aria-hidden="true" />
                  <Button variant="ghost" size="sm" className="!flex-auto !px-1.5 !gap-1.5 !text-primary whitespace-nowrap !rounded-none" onClick={() => void sendItinerary(trip)}
                    loading={pdfTripId === trip.id} disabled={pdfTripId !== null}>
                    <FilePdf size={20} aria-hidden="true" /> Itinerary PDF
                  </Button>
                  <span className="hidden sm:block w-px h-5 shrink-0 bg-dark/15" aria-hidden="true" />
                  <Button variant="ghost" size="sm" className="!hidden sm:!inline-flex !px-3 !text-primary !rounded-none" onClick={() => addEnquiry(trip.id)}
                    aria-label="Add enquiry" title="Add enquiry">
                    <UserPlus size={20} aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {!loading && !loadError && sellable.length > 0 && (
        <AddFab label="Add enquiry" onClick={() => addEnquiry(sellable.length === 1 ? sellable[0].id : '')} />
      )}
    </AdminLayout>
  );
}
