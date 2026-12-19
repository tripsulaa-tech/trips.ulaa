import type { MyBooking, MyPayment } from '../services/api/myBookings';
import { SITE_NAME } from '../constants/site';

const TYPE_LABEL: Record<MyPayment['payment_type'], string> = {
  booking_amount: 'Booking amount', advance: 'Advance', installment: 'Instalment', balance: 'Balance',
  full_payment: 'Full payment', addon: 'Add-on', refund: 'Refund',
};

// jsPDF's built-in font has no rupee sign, so amounts are written as "Rs.".
const rs = (n: number) => `Rs. ${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
// Built-in fonts only cover Latin-1, so anything else (e.g. Tamil names) is dropped rather than drawn as garbage.
const latin = (s: string | null | undefined) => (s ?? '').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '').trim();

/** A simple payment receipt made from what the customer can already see on their account. */
export async function downloadReceiptPdf(b: MyBooking, p: MyPayment): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const W = doc.internal.pageSize.getWidth();
  const M = 14;
  let y = 18;

  doc.setFont('helvetica', 'bold').setFontSize(18).text(SITE_NAME, M, y);
  doc.setFontSize(11).text(p.payment_type === 'refund' ? 'REFUND RECEIPT' : 'PAYMENT RECEIPT', W - M, y, { align: 'right' });
  y += 4;
  doc.setDrawColor(200).line(M, y, W - M, y);
  y += 9;

  const row = (label: string, value: string, bold = false) => {
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(120).text(label, M, y);
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(10).setTextColor(20).text(value || '-', W - M, y, { align: 'right', maxWidth: W - M * 2 - 40 });
    y += 7.5;
  };

  row('Receipt for', latin(b.full_name) || 'Traveller');
  row('Trip', latin(b.trip_title) || 'Ulaa trip');
  if (b.booking_id) row('Booking ID', b.booking_id);
  if (p.invoice_number) row('Invoice no.', p.invoice_number);
  row('Date', day(p.paid_at));
  row('Type', TYPE_LABEL[p.payment_type] ?? p.payment_type);
  if (p.payment_method) row('Method', p.payment_method.toUpperCase());
  y += 2;
  doc.setDrawColor(200).line(M, y, W - M, y);
  y += 9;
  row(p.payment_type === 'refund' ? 'Amount refunded' : 'Amount paid', rs(p.amount), true);
  const total = Number(b.total_amount) || 0;
  if (total > 0 && p.payment_type !== 'refund') {
    row('Trip total', rs(total));
    row('Paid so far', rs(b.amount_paid));
    row('Balance', rs(Math.max(total - (Number(b.amount_paid) || 0), 0)));
  }
  y += 6;
  doc.setFont('helvetica', 'italic').setFontSize(8).setTextColor(120)
    .text('Generated from your Ulaa account. Need an official invoice? Message us on WhatsApp.', M, y, { maxWidth: W - M * 2 });

  doc.save(`Ulaa-receipt-${b.booking_id ?? 'booking'}-${p.paid_at.slice(0, 10)}.pdf`);
}
