import { supabase } from '../../supabase';
import type { ActivityLogEntry } from '../../../types/types-index';

// =============================================
// Activity Timeline (CRM spec section 14)
// =============================================
// One append-only insert per meaningful admin action — "Website enquiry
// submitted" is logged separately, straight from the DB (see
// log_enquiry_created_activity() / on_enquiry_created_log_activity in
// add_activity_log.sql), since it has to fire from both the authenticated
// admin portal (createManualEnquiry) and the anonymous public form
// (submitEnquiry/submitGroupEnquiry) — this helper only covers the
// admin-portal side.
//
// Deliberately best-effort: a logging failure is caught and console.error'd
// rather than thrown, so a transient activity_log insert problem can never
// block the real action (recording a payment, checking someone in, ...) it
// was describing. The trade-off is an occasional gap in the timeline rather
// than a blocked booking — the right side to fail open on.
// "Trip: <title> · Departed 14 Mar 2026" — shown on cancel / no-show entries so
// the timeline says which trip it was and when it left, since the entry's own
// timestamp is only when the admin pressed the button (which can be long
// after the trip). Returns null when neither is known.
export function tripContext(e: { trip_title?: string | null; departure_date?: string | null }): string | null {
  const parts: string[] = [];
  if (e.trip_title) parts.push(`Trip: ${e.trip_title}`);
  if (e.departure_date) {
    const d = new Date(e.departure_date);
    if (!Number.isNaN(d.getTime())) {
      parts.push(`Departed ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`);
    }
  }
  return parts.length ? parts.join(' · ') : null;
}

export async function logActivity(enquiryId: string, action: string, details?: string | null): Promise<void> {
  const { error } = await supabase
    .from('activity_log')
    .insert({ enquiry_id: enquiryId, action, details: details || null });
  if (error) console.error('logActivity failed:', action, error);
}

/** Writes a timeline entry unless a matching one was already written in the last couple of minutes (or `windowMs`)
 *  (e.g. by a database function that logs the same action itself), so one action never shows twice.
 *  Same best-effort rule as logActivity: it never throws. */
export async function logActivityOnce(
  enquiryId: string,
  action: string,
  details: string | null | undefined,
  alreadyLogged: (row: { action: string; details?: string | null }) => boolean,
  windowMs = 2 * 60 * 1000,
): Promise<void> {
  try {
    const since = new Date(Date.now() - windowMs).toISOString();
    const { data } = await supabase
      .from('activity_log')
      .select('action, details')
      .eq('enquiry_id', enquiryId)
      .gte('created_at', since);
    if ((data || []).some(alreadyLogged)) return;
  } catch (err) {
    console.error('logActivityOnce check failed:', action, err);
  }
  await logActivity(enquiryId, action, details);
}

// Full, chronological (oldest first) activity timeline for one enquiry —
// powers the read-only "Activity Timeline" section on AdminEnquiryDetail.
// Nothing in this table is ever updated or deleted (enforced by RLS: no
// UPDATE/DELETE policy exists on activity_log at all), so what this
// returns is always the complete, honest history.
export async function getActivityLog(enquiryId: string): Promise<ActivityLogEntry[]> {
  const { data, error } = await supabase
    .from('activity_log')
    .select('*')
    .eq('enquiry_id', enquiryId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  const log = (data || []) as ActivityLogEntry[];

  // The ledger is the source of truth for money. A payment recorded by a path that
  // never wrote its timeline row (older bookings, a failed best-effort log, direct
  // database entries) would otherwise be missing from the history. Add a line for
  // every paid/refunded ledger row that has no log entry within a few minutes of it.
  // Payments the viewer can't read just add nothing.
  try {
    const { data: pays } = await supabase
      .from('payments')
      .select('id, amount, payment_type, payment_method, utr_number, paid_at, status, invoice_number')
      .eq('enquiry_id', enquiryId)
      .eq('status', 'paid');
    const windowMs = 5 * 60 * 1000;
    const moneyLogTimes = log
      .filter(r => /received|payment|refund|invoice|charge|collected/i.test(r.action))
      .map(r => Date.parse(r.created_at));
    const extra: ActivityLogEntry[] = [];
    for (const p of pays || []) {
      const at = Date.parse(p.paid_at);
      if (!Number.isFinite(at)) continue;
      const idx = moneyLogTimes.findIndex(t => Math.abs(t - at) <= windowMs);
      if (idx !== -1) { moneyLogTimes.splice(idx, 1); continue; } // already on the timeline
      const label = p.payment_type === 'refund' ? 'Refund' : (PAYMENT_LABELS[p.payment_type] || 'Payment');
      extra.push({
        id: `payment-${p.id}`,
        enquiry_id: enquiryId,
        action: p.payment_type === 'refund' ? 'Refund recorded' : `${label} received`,
        details: [
          `₹${Number(p.amount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
          p.payment_method || null,
          p.utr_number ? `Ref ${p.utr_number}` : null,
          p.invoice_number || null,
        ].filter(Boolean).join(' · '),
        created_at: p.paid_at,
      });
    }
    if (extra.length > 0) return [...log, ...extra].sort((a, b) => a.created_at.localeCompare(b.created_at));
  } catch (err) {
    console.error('Payment history for timeline failed:', err);
  }
  return log;
}

const PAYMENT_LABELS: Record<string, string> = {
  advance: 'Advance',
  balance: 'Balance payment',
  installment: 'Installment',
  full_payment: 'Full payment',
  booking_amount: 'Booking amount',
  addon: 'Add-on',
};

// =============================================
// Booking-email tracking
// =============================================
// Booking confirmation emails go out only when an admin sends one (see
// sendBookingEmail in utils/bookingEmail.ts). Each successful send writes one
// activity_log row with this action and the recipient address as details, so
// "was it sent, how many times, and when last" is just a count over those
// rows, with no extra table or column. The rows are immutable, so the history
// can't be edited after the fact. "Sent" means the email provider accepted
// it, not that it was delivered or opened.
export const BOOKING_EMAIL_ACTION = 'Booking email sent';

export interface BookingEmailStat {
  count: number;
  lastSentAt: string;
}

/** Same count/last-sent figures from an activity log that's already loaded
 *  (the enquiry detail page), or null when nothing has been sent. */
export function bookingEmailStatFromLog(rows: ActivityLogEntry[]): BookingEmailStat | null {
  const sent = rows.filter(r => r.action === BOOKING_EMAIL_ACTION);
  if (sent.length === 0) return null;
  const lastSentAt = sent.reduce((latest, r) => (r.created_at > latest ? r.created_at : latest), sent[0].created_at);
  return { count: sent.length, lastSentAt };
}

/** Email-sent stats for many enquiries at once, keyed by enquiry id. An
 *  enquiry that was never emailed is simply absent from the result. */
export async function getBookingEmailStats(enquiryIds: string[]): Promise<Record<string, BookingEmailStat>> {
  const stats: Record<string, BookingEmailStat> = {};
  const CHUNK = 100; // keeps the request URL a sane length
  for (let i = 0; i < enquiryIds.length; i += CHUNK) {
    const { data, error } = await supabase
      .from('activity_log')
      .select('enquiry_id, created_at')
      .eq('action', BOOKING_EMAIL_ACTION)
      .in('enquiry_id', enquiryIds.slice(i, i + CHUNK));
    if (error) throw error;
    for (const row of data || []) {
      const existing = stats[row.enquiry_id];
      stats[row.enquiry_id] = existing
        ? { count: existing.count + 1, lastSentAt: row.created_at > existing.lastSentAt ? row.created_at : existing.lastSentAt }
        : { count: 1, lastSentAt: row.created_at };
    }
  }
  return stats;
}
