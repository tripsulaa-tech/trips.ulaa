import { supabase } from '../supabase';
import { getCompletedTripBySlug } from './trips';

export { getUpcomingTrips } from './trips';

export interface PastTrip {
  slug: string;
  title: string;
  cover_image: string | null;
  start_date: string | null;
  end_date: string | null;
  has_album: boolean;
}

/** A trip that has already left, for old shared links. Null when the link matches no such trip. */
export async function getPastTrip(slug: string): Promise<PastTrip | null> {
  const { data, error } = await supabase.rpc('get_past_trip', { p_slug: slug });
  if (!error) return (data as PastTrip[] | null)?.[0] ?? null;
  // Migration not run yet: a published album can still be recognised.
  const album = await getCompletedTripBySlug(slug).catch(() => null);
  return album && {
    slug, title: album.title, cover_image: album.cover_image ?? null,
    start_date: album.trip_date ?? null, end_date: null, has_album: true,
  };
}
