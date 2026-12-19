import { useEffect, useState } from 'react';
import { getOngoingTrips } from '../services/api';
import type { UpcomingTrip } from '../types/types-index';
import { useLiveRefresh, PUBLIC_LIVE } from './useLiveRefresh';

/** Trips that have already left and are still running (between their start and end dates), for the public "On the road" strip. */
export function useOngoingTrips(): UpcomingTrip[] {
  const [trips, setTrips] = useState<UpcomingTrip[]>([]);

  useEffect(() => {
    let active = true;
    getOngoingTrips()
      .then(data => { if (active) setTrips(data); })
      .catch(() => { /* the strip simply stays hidden */ });
    return () => { active = false; };
  }, []);

  useLiveRefresh(['upcoming_trips'], () => getOngoingTrips().then(data => setTrips(data)), PUBLIC_LIVE);

  return trips;
}
