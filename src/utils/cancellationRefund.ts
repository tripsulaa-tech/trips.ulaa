// Refund estimate shown in the Cancel Booking popups. Follows the default
// Terms & Conditions (constants/terms.ts, clause 3): the advance is never
// refunded, and the rest depends on trip type and days left to departure.

export interface RefundEstimate {
  advanceKept: number;
  refund: number;
  rule: string;
}

export function estimateRefund(input: {
  amountPaid: number;
  advance: number;
  thirdPartyCharges: number;
  tripType?: 'domestic' | 'international';
  departureDate?: string;
  isNoShow: boolean;
  today?: Date;
}): RefundEstimate {
  const { amountPaid, advance, thirdPartyCharges, tripType, departureDate, isNoShow, today = new Date() } = input;
  const advanceKept = Math.min(Math.max(advance, 0), amountPaid);
  const beyondAdvance = amountPaid - advanceKept;
  const result = (refund: number, rule: string) => ({ advanceKept, refund: Math.max(Math.round(refund), 0), rule });

  if (isNoShow) return result(0, 'No-show: no refund.');

  if (!tripType || !departureDate) {
    return result(beyondAdvance - thirdPartyCharges, 'Trip type or departure date is missing, so check the date window before refunding.');
  }

  const [y, m, d] = departureDate.slice(0, 10).split('-').map(Number);
  const days = Math.round(
    (Date.UTC(y, m - 1, d) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86_400_000
  );
  const when = `${tripType === 'domestic' ? 'Domestic' : 'International'}, ${days} day${days === 1 ? '' : 's'} to departure`;

  if (tripType === 'domestic') {
    if (days > 15) return result(beyondAdvance - thirdPartyCharges, `${when}: only the advance and third-party charges are kept.`);
    if (days > 7) return result(beyondAdvance * 0.5 - thirdPartyCharges, `${when}: 50% of the amount beyond the advance, less third-party charges.`);
    return result(0, `${when}: no refund within 7 days.`);
  }

  if (days > 30) return result(beyondAdvance - thirdPartyCharges, `${when}: only the advance and third-party charges are kept.`);
  return result(0, `${when}: no refund within 30 days.`);
}
