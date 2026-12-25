import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import type { TripPhase } from '../../utils/tripPhase';
import TripPhaseBadge from '../../components/ui/TripPhaseBadge';

/** Shown on a trip page once the trip has reached its start date: says what is happening and points to the next trips (booking is closed). */
export default function TripPhaseBanner({ phase }: { phase: TripPhase }) {
  if (phase.phase === 'upcoming') return null;
  const message =
    phase.phase === 'live'
      ? 'This trip is on the road right now, so booking is closed. The next adventure could be yours.'
      : phase.phase === 'today'
        ? phase.totalDays === 1
          ? 'This trip is happening today, so booking is closed.'
          : 'This trip leaves today, so booking is closed. See what is coming next.'
        : 'This trip has ended. See what is coming next.';
  return (
    <div role="status" className="border-b border-success-border bg-success-bg px-4 py-3 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[84rem] flex-wrap items-center gap-x-4 gap-y-2">
        <TripPhaseBadge phase={phase} />
        <p className="min-w-0 flex-1 text-body text-dark">{message}</p>
        <Link
          to="/trips"
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-button font-semibold text-primary hover:underline"
        >
          See upcoming trips <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
