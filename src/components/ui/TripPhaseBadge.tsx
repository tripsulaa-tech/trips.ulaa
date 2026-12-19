import { tripPhaseLabel, type TripPhase } from '../../utils/tripPhase';

/** Status pill for a trip that has reached its start date ("Leaves today", "Happening now · Day 2 of 7", "Trip ended"). */
export default function TripPhaseBadge({ phase, className = '' }: { phase: TripPhase; className?: string }) {
  if (phase.phase === 'upcoming') return null;
  const tone =
    phase.phase === 'live' ? 'bg-success-fg text-white'
    : phase.phase === 'today' ? 'bg-primary text-white'
    : 'bg-dark/70 text-white';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-button font-semibold shadow-warm-lg ring-1 ring-inset ring-white/15 ${tone} ${className}`}>
      {phase.phase === 'live' && (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full rounded-full bg-white/70 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
      )}
      {tripPhaseLabel(phase)}
    </span>
  );
}
