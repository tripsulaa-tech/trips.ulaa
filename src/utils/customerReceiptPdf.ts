import type { MyBooking } from '../services/api/myBookings';
import type { Enquiry, Payment } from '../types/types-index';
import { SITE_ORIGIN } from '../constants/site';

/**
 * The customer's invoice: the very same PDF our team sends from the admin app (same layout, logo, payment
 * table, totals and footer), built from what the customer's own account holds.
 */
export async function downloadReceiptPdf(b: MyBooking): Promise<void> {
  const { downloadInvoicePdf } = await import('./invoicePdf');
  const payments: Payment[] = [...b.payments]
    .sort((x, y) => x.paid_at.localeCompare(y.paid_at))
    .map((p) => ({
      id: p.id,
      enquiry_id: b.id,
      amount: Number(p.amount) || 0,
      payment_type: p.payment_type,
      payment_method: p.payment_method ?? undefined,
      utr_number: p.utr_number ?? null,
      paid_at: p.paid_at,
      notes: p.notes ?? undefined,
      created_at: p.paid_at,
      invoice_number: p.invoice_number,
      status: p.status,
    }));
  // Only the fields the invoice prints are filled in; the rest of an enquiry isn't the customer's to see.
  const enquiry = {
    id: b.id,
    booking_id: b.booking_id,
    full_name: b.full_name,
    phone: b.phone,
    email: b.email,
    city: b.city ?? undefined,
    trip_id: b.trip_id ?? undefined,
    trip_title: b.trip_title ?? undefined,
    package_type: b.package_type ?? undefined,
    package_name: b.package_name ?? undefined,
    total_amount: Number(b.total_amount) || 0,
    amount_paid: Number(b.amount_paid) || 0,
    discount_amount: Number(b.discount_amount) || 0,
    discount_reason: b.discount_reason ?? null,
    balance_due_date: b.balance_due_date ?? undefined,
  } as unknown as Enquiry;
  const tripUrl = b.trip_slug ? `${SITE_ORIGIN}/trips/${b.trip_slug}` : null;
  await downloadInvoicePdf(enquiry, payments, tripUrl);
}
