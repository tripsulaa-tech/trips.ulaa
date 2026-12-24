import type { Enquiry, Payment } from '../types/types-index';

/**
 * The booking as it stood when one particular payment was raised, so each payment can be shared as its own
 * invoice. Lists the payments up to and including that one, with Paid and Balance worked out to that point.
 */
export function invoiceAsOfPayment(enquiry: Enquiry, payments: Payment[], paymentId: string): { enquiry: Enquiry; payments: Payment[] } {
  const when = (p: Payment) => Date.parse(p.paid_at || p.created_at) || 0;
  const ordered = [...payments].sort((a, b) => when(a) - when(b));
  const index = ordered.findIndex(p => p.id === paymentId);
  if (index < 0) throw new Error('Payment not found');

  const included = new Set(ordered.slice(0, index + 1).map(p => p.id));
  const amountPaid = payments.reduce((sum, p) => {
    if (!included.has(p.id) || p.status === 'pending') return sum;
    return sum + (p.payment_type === 'refund' ? -Math.abs(p.amount) : p.amount);
  }, 0);
  // Add-ons raised afterwards weren't part of the total at that time.
  const laterAddons = ordered.slice(index + 1).reduce((sum, p) => sum + (p.payment_type === 'addon' ? p.amount : 0), 0);

  return {
    enquiry: {
      ...enquiry,
      amount_paid: amountPaid,
      total_amount: enquiry.total_amount ? enquiry.total_amount - laterAddons : enquiry.total_amount,
    },
    payments: payments.filter(p => included.has(p.id)),
  };
}
