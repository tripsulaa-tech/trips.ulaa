import type { UpcomingTrip } from '../types/types-index';

/**
 * Where a trip is in time, from the visitor's point of view:
 *   upcoming  before the start date: bookable as usual
 *   today     the start date itself: the trip leaves today, booking is closed
 *   live      after the start date, up to and including the end date: the trip is happening now
 *   ended     after the end date
 * Every page (cards, listings, the trip page) uses this one helper so they never disagree.
 */
export type TripPhaseName = 'upcoming' | 'today' | 'live' | 'ended';

export interface TripPhase {
  phase: TripPhaseName;
  /** Which day of the trip it is (1-based). Only meaningful for 'today', 'live' and 'ended'. */
  day: number;
  totalDays: number;
}

/** Today's calendar date in India (YYYY-MM-DD), whatever time zone the device or server is in. */
export function todayInIndia(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

// Whole days since 1970 for a YYYY-MM-DD (or longer ISO) date; no time zone is involved.
const dayNumber = (iso: string): number => Math.floor(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86_400_000);

export function tripPhase(
  trip: Pick<UpcomingTrip, 'start_date' | 'end_date' | 'status'>,
  now: Date = new Date(),
): TripPhase {
  // "Coming soon" trips have no confirmed date yet, so they are never started or ended.
  if (trip.status === 'coming_soon' || !trip.start_date) return { phase: 'upcoming', day: 0, totalDays: 0 };
  const start = dayNumber(trip.start_date);
  const end = Math.max(start, trip.end_date ? dayNumber(trip.end_date) : start);
  const today = dayNumber(todayInIndia(now));
  const totalDays = end - start + 1;
  if (today < start) return { phase: 'upcoming', day: 0, totalDays };
  const day = today - start + 1;
  if (today === start) return { phase: 'today', day, totalDays };
  if (today <= end) return { phase: 'live', day, totalDays };
  return { phase: 'ended', day: totalDays, totalDays };
}

/** Short label for a badge or banner, e.g. "Happening now · Day 2 of 7". Empty for an upcoming trip. */
export function tripPhaseLabel(p: TripPhase): string {
  switch (p.phase) {
    case 'today': return p.totalDays === 1 ? 'Happening today' : 'Leaves today';
    case 'live': return `Happening now · Day ${p.day} of ${p.totalDays}`;
    case 'ended': return 'Trip ended';
    default: return '';
  }
}

/** A trip that has reached its start date can no longer be booked. */
export const isBookingClosed = (p: TripPhase): boolean => p.phase !== 'upcoming';
