import { supabase } from '../../supabase';
import { passCaptcha } from '../../../utils/captcha';
import type { Enquiry, BookingFormData } from '../../../types/types-index';
import { getTripAvailability } from '../trips';
import { enquirySource, isRateLimitedError, isSeatsUnavailableError, computeAutoStatus, computeBookingStatus, computeJourneyStage, refreshJourneyStage } from './shared';

// =============================================
// Enquiries — creation / intake
// =============================================

// Public inserts only: adds the CAPTCHA pass header, when there is one.
async function insertEnquiries(rows: object | object[]) {
  const headers = await passCaptcha();
  const query = supabase.from('enquiries').insert(rows);
  for (const [name, value] of Object.entries(headers)) query.setHeader(name, value);
  return query;
}

// The (trip_id, name, phone, email) unique constraint (active enquiries
// only — cancelled ones are excluded) means an exact literal re-submission
// throws a Postgres 23505. Surfaced as a distinct error so the UI can show
// "you've already enquired" instead of a generic failure. Deliberately
// keyed on all three fields together (not email/phone alone) so a family
// booking several seats through one shared contact still works fine.
export async function submitEnquiry(enquiry: BookingFormData): Promise<void> {
  const { error } = await insertEnquiries(enquiry);
  if (error) {
    // Log the raw Postgrest error so the real cause (bad column, NOT NULL
    // violation, check constraint, RLS, etc.) is visible in devtools instead
    // of only surfacing as a generic "Something went wrong" in the UI.
    // Dev-only: in production this would hand a probing visitor free
    // schema/constraint/trigger details for reconnaissance.
    if (import.meta.env.DEV) {
      console.error('submitEnquiry failed:', error.code, error.message, error.details, error.hint);
    }
    if (error.code === '23505') {
      throw new Error('DUPLICATE_ENQUIRY');
    }
    if (error.message?.includes('CAPTCHA_REQUIRED')) {
      throw new Error('CAPTCHA_REQUIRED');
    }
    if (isRateLimitedError(error)) {
      throw new Error('RATE_LIMITED');
    }
    if (isSeatsUnavailableError(error)) {
      throw new Error('SEATS_UNAVAILABLE');
    }
    // error here is a PostgrestError, not a JS Error instance, so it's
    // wrapped so BookingForm's `err instanceof Error` checks don't silently
    // discard error.message on the way to its generic fallback copy.
    throw new Error(error.message || 'ENQUIRY_INSERT_FAILED');
  }
}

// General "Contact Us" message — not tied to a specific trip (trip_id left
// null), used by ContactPage.tsx. Kept separate from submitEnquiry/
// BookingFormData because a general enquiry doesn't have age/city/
// emergency_contact/food_preference/terms_accepted to collect. Still goes
// through the same enquiries table and the same error-marker conventions as
// every other insert path here, rather than the page hitting supabase
// directly — see enquiries_contact_message_active_unique in
// add_contact_message_dedupe.sql for why this can also throw
// DUPLICATE_ENQUIRY on an accidental double-submit.
export async function submitContactEnquiry(contact: {
  full_name: string;
  email: string;
  phone?: string;
  message: string;
}): Promise<void> {
  const { error } = await insertEnquiries({
    full_name: contact.full_name.trim(),
    email: contact.email.trim(),
    // enquiries.phone is NOT NULL in the schema, so '' is the "not
    // provided" sentinel here (matches the rest of the app, which treats
    // an empty string the same as absent when building tel:/WhatsApp
    // links) — trimmed so accidental whitespace-only input doesn't count
    // as "provided" either.
    phone: contact.phone?.trim() || '',
    message: contact.message.trim(),
    trip_id: null,
  });
  if (error) {
    if (error.code === '23505') {
      throw new Error('DUPLICATE_ENQUIRY');
    }
    if (error.message?.includes('CAPTCHA_REQUIRED')) {
      throw new Error('CAPTCHA_REQUIRED');
    }
    if (isRateLimitedError(error)) {
      throw new Error('RATE_LIMITED');
    }
    throw error;
  }
}

// Group booking — the public form's "Group" option. Inserts one enquiry row
// per seat (groupSize of them), all carrying the same submitted
// name/phone/email/etc, so each seat still counts individually toward trip
// capacity and can have its own payment/status/cancellation tracked in
// Admin. Rows are tied together with a shared group_id and group_size, and
// group_seq (1..groupSize) is what lets otherwise-identical rows coexist
// under the duplicate-submission unique index — see
// add_group_bookings.sql.
// food_preference is the one exception to "same details on every row" —
// a group can be a mix of veg/non-veg, so it's collected per-seat on the
// form (see BookingForm's group food-preference stepper) and passed here
// as an array of length groupSize, one entry per seat.
// Like food, the package choice is per seat: `seatPackages` (optional, one
// entry per seat) carries each seat's package_id + option ids. Ids only —
// the DB prices every row (see add_trip_packages.sql).
export async function submitGroupEnquiry(
  enquiry: BookingFormData,
  groupSize: number,
  foodPreferences: ('veg' | 'non_veg')[],
  seatPackages?: { package_id: string | null; selected_option_ids: string[] }[],
): Promise<void> {
  const groupId = crypto.randomUUID();
  const rows = Array.from({ length: groupSize }, (_, i) => ({
    ...enquiry,
    food_preference: foodPreferences[i],
    ...(seatPackages?.[i] ? { package_id: seatPackages[i].package_id, selected_option_ids: seatPackages[i].selected_option_ids } : {}),
    group_id: groupId,
    group_size: groupSize,
    group_seq: i + 1,
  }));
  const { error } = await insertEnquiries(rows);
  if (error) {
    if (error.code === '23505') {
      throw new Error('DUPLICATE_ENQUIRY');
    }
    if (error.message?.includes('CAPTCHA_REQUIRED')) {
      throw new Error('CAPTCHA_REQUIRED');
    }
    if (isRateLimitedError(error)) {
      throw new Error('RATE_LIMITED');
    }
    if (isSeatsUnavailableError(error)) {
      throw new Error('SEATS_UNAVAILABLE');
    }
    throw error;
  }
}

// Live, uncached snapshot of one trip's seat numbers — queried right before
// a booking submission decides enquiry-vs-waitlist, instead of trusting
// whatever was true when the trip page first loaded. Mirrors the same
// total/booked/waitlist-reserved math getUpcomingTrips() and
// getUpcomingTripBySlug() use for the public "seats left" figure (see
// publicSeatsLeft() in utils/utils-index.ts), just re-fetched fresh at
// submit time. This closes most of the "two people submit against the same
// stale seats-left number" race; the SEATS_UNAVAILABLE DB trigger (see
// add_enquiry_capacity_enforcement.sql) is the hard backstop for whatever's
// left of that window. Returns null on any fetch failure so callers can
// fall back to their existing cached number rather than blocking submission.
export async function getTripSeatSnapshot(
  tripId: string
): Promise<{ totalSeats: number | null; seatsBooked: number; waitlistReserved: number } | null> {
  const [{ data, error }, availability] = await Promise.all([
    supabase.from('upcoming_trips').select('total_seats').eq('id', tripId).single(),
    getTripAvailability(),
  ]);
  if (error || !data) return null;
  return {
    totalSeats: data.total_seats,
    // Stand-in, not the real count: all seats if sold out, otherwise none. A group that
    // doesn't fit is refused by the database and moved to the waitlist.
    seatsBooked: availability[tripId]?.sold_out ? data.total_seats : 0,
    waitlistReserved: 0,
  };
}

// Manual enquiry entry — for walk-ins, phone calls, WhatsApp messages, etc.
// that never came through the website's booking form. If an amount is paid
// up front, this books a seat, logs it to the payments ledger, and sets
// status/booking_status/is_paid the same way recordPayment does above.
export async function createManualEnquiry(
  enquiry: Partial<Enquiry>,
  paymentOptions?: { payment_method?: string; utr_number?: string }
): Promise<Enquiry> {
  if (enquirySource() === 'sales_enquiries') {
    // Send only lead fields. The existing insert trigger quotes linked trips.
    const { full_name, phone, email, age, city, trip_id, trip_title, source, message,
      food_preference, package_id, package_name, selected_option_ids } = enquiry;
    const { data, error } = await supabase.from('sales_enquiries').insert({
      full_name, phone, email, age, city, trip_id, trip_title, source, message,
      food_preference, package_id, package_name, selected_option_ids,
    }).select().single();
    if (error?.code === '23505') throw new Error('DUPLICATE_ENQUIRY');
    if (error) throw error;
    return data;
  }
  const amountPaid = enquiry.amount_paid || 0;
  const totalAmount = enquiry.total_amount ?? null;
  if (amountPaid < 0) {
    throw new Error('Amount paid cannot be negative.');
  }
  if (totalAmount != null && totalAmount > 0 && amountPaid > totalAmount) {
    throw new Error("Amount paid can't exceed the total amount.");
  }
  const isPaidFull = !!totalAmount && amountPaid >= totalAmount;
  const status = computeAutoStatus(amountPaid, totalAmount, enquiry.status || 'new');
  const bookingStatus = computeBookingStatus(
    amountPaid,
    totalAmount,
    enquiry.booking_amount || 0,
    enquiry.balance_due_date,
    undefined
  );
  // journey_stage computed as if amount_paid were already 0 (the ledger
  // insert below, if any, is refreshed via refreshJourneyStage afterwards).
  const journeyStage = computeJourneyStage({
    status,
    amount_paid: 0,
    total_amount: totalAmount,
    booking_amount: enquiry.booking_amount || 0,
    balance_due_date: enquiry.balance_due_date,
    checked_in_at: null,
    booking_status: bookingStatus,
  });

  // Don't insert amount_paid directly if we're about to log it to the
  // ledger — let the trigger set it, so the two never drift apart.
  const rest = { ...enquiry };
  delete rest.amount_paid;
  const { data, error } = await supabase
    .from('enquiries')
    .insert({ ...rest, amount_paid: 0, is_paid: isPaidFull, status, booking_status: bookingStatus, journey_stage: journeyStage, booking_state: 'active' })
    .select()
    .single();
  if (error) {
    if (error.code === '23505') {
      throw new Error('DUPLICATE_ENQUIRY');
    }
    throw error;
  }

  if (amountPaid > 0) {
    const { error: paymentError } = await supabase.from('payments').insert({
      enquiry_id: data.id,
      amount: amountPaid,
      payment_type: isPaidFull ? 'full_payment' : 'advance',
      payment_method: paymentOptions?.payment_method,
      utr_number: paymentOptions?.utr_number || null,
      notes: 'Initial payment recorded at enquiry creation',
    });
    if (paymentError) {
      // The enquiry row above was already committed — it's a separate
      // insert, not one transaction with this payment. If logging the
      // payment fails (most commonly: the trip filled up in between and
      // the enforce_trip_capacity DB trigger rejected it), don't leave
      // that bare, unpaid enquiry behind as an orphan that then shows up
      // in the list on its own. Delete it and surface the real error.
      // Retry the cleanup once if the first attempt fails (e.g. transient
      // network hiccup) — an orphaned unpaid enquiry is worse than a
      // slightly longer error path.
      const cleanup = () => supabase.from('enquiries').delete().eq('id', data.id);
      const { error: deleteError } = await cleanup();
      if (deleteError) {
        console.error('Orphan cleanup failed, retrying:', deleteError);
        await cleanup();
      }
      throw paymentError;
    }
    // Re-fetch: inserting the payment above cascades, via DB triggers, into
    // both enquiries.amount_paid and the trip's seats_booked count being
    // recomputed from real data — no manual seat adjustment needed here.
    // Also brings journey_stage in line with the real amount_paid, which
    // may put it a stage further along than the pre-payment value computed
    // above (e.g. straight to 'confirmed'/'fully_paid').
    return refreshJourneyStage(data.id);
  }

  return data;
}
