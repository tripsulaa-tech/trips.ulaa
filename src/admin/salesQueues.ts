import type { Enquiry, UpcomingTrip, WaitlistEntry } from '../types/types-index';
import { getEnquiries } from '../services/api';
import { canSetFollowUp } from './enquiries/AdminEnquiryCommon';

// Include older outstanding bookings even when the newest leads fill a Supabase page.
// getEnquiries() already pages through the whole list (and reads the sales view for sales logins).
export const loadSalesEnquiries = (): Promise<Enquiry[]> => getEnquiries();

const ist = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
export const localDay = (date: Date) => ist.format(date).slice(0, 10);
export const localClock = (date: Date) => ist.format(date).slice(-5);
/** What a salesperson works on: enquiries for trips starting today or later, plus general
 *  enquiries with no trip. If the trips list is empty (not loaded), nothing is hidden. */
export function upcomingEnquiries(enquiries: Enquiry[], trips: UpcomingTrip[]): Enquiry[] {
  if (trips.length === 0) return enquiries;
  const today = localDay(new Date());
  const ids = new Set(trips.filter(t => t.start_date >= today).map(t => t.id));
  return enquiries.filter(e => !e.trip_id || ids.has(e.trip_id));
}
export function daysAway(day: string, today: string) {
  return (Date.parse(day) - Date.parse(today)) / 86400000;
}

export function waitlistTasks(entries: WaitlistEntry[], trips: UpcomingTrip[], now: Date) {
  const today = localDay(now);
  const available = new Map(trips.filter(t => t.start_date >= today && t.status === 'published')
    .map(t => [t.id, Math.max(0, (t.total_seats || 0) - (t.seats_booked || 0))]));
  const tasks: { entry: WaitlistEntry; text: string; urgent: boolean; priority: number }[] = [];
  // Existing offers keep their place until explicitly released in Waitlist.
  const ordered = entries.filter(e => available.has(e.trip_id) && ['waiting', 'notified'].includes(e.status))
    .sort((a, b) => Number(b.status === 'notified') - Number(a.status === 'notified') ||
      a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  for (const entry of ordered) {
    const need = (entry.group_size || 1) - (entry.converted_enquiry_ids?.length || 0);
    if (need <= 0) continue;
    const free = available.get(entry.trip_id) || 0;
    available.set(entry.trip_id, Math.max(0, free - need));
    if (entry.status === 'notified') {
      const expiry = entry.offer_expiry ? Date.parse(entry.offer_expiry) : NaN;
      const left = expiry - now.getTime();
      const text = !Number.isFinite(expiry) ? 'Check offer deadline' :
        (left <= 0 ? 'Offer past deadline · review' : 'Offer expires') + ' · ' +
        new Date(expiry).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + ' IST';
      tasks.push({ entry, text, urgent: !Number.isFinite(expiry) || left <= 86400000,
        priority: Number.isFinite(expiry) ? left : 0 });
    } else if (free >= need) {
      tasks.push({ entry, text: 'Ready to offer · ' + need + (need === 1 ? ' seat' : ' seats'), urgent: true, priority: 86400000 });
    }
  }
  return tasks.sort((a, b) => a.priority - b.priority);
}

export const tabs = {
  today: ['Today', 'Overdue and due today, then new leads and leads without a next step.'],
  new: ['New leads', 'Start with the oldest unanswered enquiries. Log the result after each call.'],
  follow: ['Follow-ups', 'Lead callbacks and contacted leads that still need a date.'],
  reminders: ['Reminders', 'All scheduled calls and booking reminders, including future dates.'],
  waitlist: ['Waitlist', 'Review open offers and available seats in signup order. Confirm availability in Waitlist before making an offer.'],
  payment: ['Unpaid', 'Pending advances and partial payments. Open Details to check receipts or record a payment.'],
};
export type Tab = keyof typeof tabs;

export function salesQueues(enquiries: Enquiry[], today: string, trips: UpcomingTrip[] = []) {
  const starts = new Map(trips.map(t => [t.id, t.start_date]));
  const queues: Record<Exclude<Tab, 'waitlist'>, { e: Enquiry; key: string; payment: string; unscheduled: boolean }[]> =
    { today: [], new: [], follow: [], reminders: [], payment: [] };
  for (const e of enquiries) {
    if (e.deleted_at || e.cancelled_at || e.is_no_show || e.booking_state === 'cancelled' ||
        ['cancelled', 'completed'].includes(e.booking_status ?? '') ||
        ['not_interested', 'cancelled', 'completed'].includes(e.journey_stage)) continue;
    const received = e.has_payment ?? e.amount_paid > 0;
    const paid = e.sales_payment_status === 'paid' || e.is_paid || e.booking_status === 'fully_paid' ||
      ['fully_paid', 'checked_in'].includes(e.journey_stage) ||
      (Number(e.total_amount) > 0 && Number(e.amount_paid) >= Number(e.total_amount));
    if (e.status === 'closed' && !paid && !received) continue;
    const fresh = !paid && !received && e.status === 'new';
    const departure = e.departure_date || starts.get(e.trip_id || '');
    const payment = (!departure || departure >= today) && !paid && !fresh && (e.sales_payment_status === 'unpaid' || e.sales_payment_status === 'partial' || Number(e.total_amount) > 0 ||
      ['advance_pending', 'balance_pending'].includes(e.journey_stage))
      ? (received ? 'Part paid' : 'Unpaid') : '';
    const lead = !paid && !fresh && canSetFollowUp(e);
    const unscheduled = lead && !e.follow_up_at && !e.booking_follow_up_at && !received;
    const callback = e.follow_up_at ? e.follow_up_at + (e.follow_up_time || '') : '';
    // Payment can clear before a saved collection reminder. Keep document
    // reminders on paid bookings, but don't prompt another payment call.
    const reminder = e.booking_follow_up_at && !(paid && e.booking_follow_up_type === 'balance_payment') ? e.booking_follow_up_at + (e.booking_follow_up_time || '') : '';
    const deadline = payment && e.balance_due_date || '';
    const first = [callback, reminder, deadline].filter(Boolean).sort()[0];
    const row = { e: { ...e, departure_date: departure, booking_follow_up_at: reminder ? e.booking_follow_up_at : null }, key: e.created_at, payment, unscheduled };
    if (fresh) queues.new.push(row);
    if (unscheduled || callback || reminder) queues.follow.push({ ...row, key: [callback, reminder].filter(Boolean).sort()[0] || '~' });
    if (callback || reminder) queues.reminders.push({ ...row, key: [callback, reminder].filter(Boolean).sort()[0] });
    if (payment) queues.payment.push({ ...row, key: deadline || '~' });
    if (first && first.slice(0, 10) <= today) queues.today.push({ ...row, key: first });
    else if (fresh || unscheduled) queues.today.push({ ...row, key: '~' + e.created_at });
  }
  for (const list of Object.values(queues)) {
    list.sort((a, b) => a.key === b.key ? a.e.created_at.localeCompare(b.e.created_at) : a.key < b.key ? -1 : 1);
  }
  return queues;
}

