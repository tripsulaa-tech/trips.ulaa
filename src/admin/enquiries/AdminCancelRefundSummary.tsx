// Advance / refund breakdown shown inside both Cancel Booking popups.
import { useEffect, useState } from 'react';
import { supabase } from '../../services/supabase';
import { estimateRefund } from '../../utils/cancellationRefund';
import { formatPrice } from '../../utils/utils-index';
import type { Enquiry } from '../../types/types-index';

export default function AdminCancelRefundSummary({
  enquiry,
  thirdPartyCharges,
  isNoShow,
}: {
  enquiry: Enquiry;
  thirdPartyCharges: number | '';
  isNoShow: boolean;
}) {
  // The advance lives on the trip; booking_amount on the enquiry wins if set.
  const [tripAdvance, setTripAdvance] = useState<{ tripId: string; amount: number } | null>(null);
  const tripId = enquiry.trip_id;

  useEffect(() => {
    if (!tripId) return;
    let active = true;
    supabase
      .from('upcoming_trips')
      .select('advance_amount')
      .eq('id', tripId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setTripAdvance({ tripId, amount: Number(data?.advance_amount) || 0 });
      });
    return () => { active = false; };
  }, [tripId]);

  const loading = !!tripId && tripAdvance?.tripId !== tripId;
  if (loading && !enquiry.booking_amount) {
    return <p className="text-xs text-dark-muted">Checking the advance amount…</p>;
  }

  const advance = enquiry.booking_amount || (tripId ? tripAdvance?.amount : 0) || 0;
  const amountPaid = enquiry.amount_paid || 0;
  const { advanceKept, refund, rule } = estimateRefund({
    amountPaid,
    advance,
    thirdPartyCharges: thirdPartyCharges === '' ? 0 : thirdPartyCharges,
    tripType: enquiry.trip_type,
    departureDate: enquiry.departure_date,
    isNoShow,
  });

  return (
    <div className="bg-background-warm rounded-md px-3 py-2.5 text-sm space-y-1" aria-live="polite">
      <div className="flex justify-between"><span className="text-dark-muted">Amount paid</span><span className="text-dark">{formatPrice(amountPaid)}</span></div>
      {advance > 0 && (
        <div className="flex justify-between"><span className="text-dark-muted">Advance (non-refundable)</span><span className="text-dark">{formatPrice(advanceKept)}</span></div>
      )}
      {advance > 0 || refund === 0 ? (
        <>
          <div className="flex justify-between font-medium text-dark"><span>Estimated refund</span><span>{formatPrice(refund)}</span></div>
          <p className="text-2xs text-dark-muted">{rule}</p>
        </>
      ) : (
        <p className="text-2xs text-orange-800">No advance amount is set for this trip, so the refund can't be estimated. Add it under the trip's pricing.</p>
      )}
    </div>
  );
}
