import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TripCard from '../../components/ui/TripCard';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import { getUpcomingTrips, type PastTrip } from '../../services/api/pastTrips';
import { WHATSAPP_NUMBER } from '../../constants/site';
import { formatDate, formatDateRange, getWhatsAppLink } from '../../utils/utils-index';
import { todayInIndia, tripPhase } from '../../utils/tripPhase';
import type { UpcomingTrip } from '../../types/types-index';

const LINK = 'inline-flex items-center justify-center rounded-md min-h-[48px] px-6 text-sm sm:text-base font-button font-semibold border-2 border-primary transition-colors';
const PRIMARY = `${LINK} bg-primary text-white shadow-warm hover:bg-primary-dark`;
const OUTLINE = `${LINK} text-primary hover:bg-primary hover:text-white`;

/** Shown when someone opens an old shared link to a trip that has already left. */
export default function TripPastState({ trip }: { trip: PastTrip }) {
  const [next, setNext] = useState<UpcomingTrip[]>([]);
  useEffect(() => {
    getUpcomingTrips()
      .then(all => setNext(all.filter(t => t.status === 'published' && tripPhase(t).phase === 'upcoming').slice(0, 3)))
      .catch(() => {});
  }, []);

  const running = !!trip.end_date && trip.end_date >= todayInIndia();
  const when = !trip.start_date ? '' : trip.end_date ? formatDateRange(trip.start_date, trip.end_date) : formatDate(trip.start_date);

  return (
    <section className="px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 pb-14 sm:pb-20">
      <div className="mx-auto w-full max-w-6xl">
        <div className="grid items-center gap-8 lg:gap-14 lg:grid-cols-2">
          {trip.cover_image && (
            <img src={trip.cover_image} alt={trip.title} className="w-full aspect-[4/3] object-cover rounded-lg shadow-card" />
          )}
          <div>
            <p className="font-script text-3xl md:text-4xl text-primary">{running ? 'They’re on the road' : 'That’s a wrap'}</p>
            <h1 className="mt-3 font-display font-bold text-dark text-balance text-3xl sm:text-4xl">{trip.title}</h1>
            {when && <p className="mt-2 text-body font-semibold text-dark-muted">{when}</p>}
            <p className="mt-4 text-dark-muted leading-relaxed sm:text-lg">
              {running ? 'This trip is happening right now, so booking is closed.' : 'You just missed this one. This trip is already complete.'}
              {' '}Your next adventure is waiting.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <Link to="/trips" className={PRIMARY}>See upcoming trips</Link>
              {trip.has_album && <Link to={`/completed-trips/${trip.slug}`} className={OUTLINE}>View trip photos</Link>}
            </div>
            <a
              href={getWhatsAppLink(WHATSAPP_NUMBER, `Hi Ulaa! I missed "${trip.title}". Will you run it again?`)}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex items-center gap-2 text-sm font-button font-semibold text-[#128C7E] hover:underline underline-offset-4"
            >
              <WhatsAppIcon size={18} aria-hidden="true" />
              Ask us if this trip is coming back
            </a>
          </div>
        </div>

        {next.length > 0 && (
          <>
            <h2 className="mt-12 mb-5 font-display font-bold text-dark text-2xl">Join one of these next</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {next.map((t, i) => <TripCard key={t.id} trip={t} index={i} />)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
