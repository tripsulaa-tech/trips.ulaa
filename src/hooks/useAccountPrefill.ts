import { useEffect, useState } from 'react';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { fetchMyBookings } from '../services/api/myBookings';
import { fetchMyProfile } from '../services/api/myProfile';
import { draftFromPerson } from '../utils/rebookPrefill';
import { takeTypedDetails } from '../utils/signInDraft';
import type { BookingFormDraft } from '../types/types-index';

/**
 * For a signed-in customer: their saved contact details (falling back to their newest booking and
 * their Google name and email), as a booking-form draft. Null for visitors, or while loading.
 * Food preference is never filled in: it changes from trip to trip.
 */
export function useAccountPrefill(): BookingFormDraft | null {
  const { user } = useCustomerAuth();
  const userId = user?.id;
  const [draft, setDraft] = useState<BookingFormDraft | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const meta = (user?.user_metadata ?? {}) as { full_name?: string; name?: string };
    Promise.allSettled([fetchMyProfile(), fetchMyBookings()]).then(([pr, bk]) => {
      if (!active) return;
      const contact = pr.status === 'fulfilled' ? pr.value.data.contact : undefined;
      const newest = bk.status === 'fulfilled'
        ? [...bk.value.bookings].sort((a, b) => (b.booked_on ?? '').localeCompare(a.booked_on ?? ''))[0]
        : undefined;
      // Anything typed just before signing in wins over what is saved.
      const typed = takeTypedDetails();
      setDraft(draftFromPerson({
        full_name: typed.full_name || contact?.name || newest?.full_name || meta.full_name || meta.name || '',
        age: typed.age || contact?.age || newest?.age || null,
        phone: typed.phone || contact?.phone || newest?.phone || '',
        email: typed.email || contact?.email || user?.email || newest?.email || '',
        city: typed.city || contact?.city || newest?.city || '',
        emergency_contact: typed.emergency_contact || contact?.emergency_contact || newest?.emergency_contact || '',
      }));
    });
    return () => { active = false; };
  }, [userId, user?.email, user?.user_metadata]);

  return userId ? draft : null;
}
