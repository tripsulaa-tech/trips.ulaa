import type { User } from '@supabase/supabase-js';
import { formatDate, formatPrice } from '../../utils/utils-index';
import type { MyBooking, MyBookingsData, MyPayment, MyWaitlistSpot } from '../../services/api/myBookings';
import type { MyProfile, ProfileData } from '../../services/api/myProfile';

export type Tab = 'upcoming' | 'past' | 'cancelled' | 'waitlist' | 'payments' | 'photos' | 'travellers' | 'rewards' | 'details' | 'notifications';
/** The tabs that list bookings or waitlist spots (drawn by each layout); the rest share one body in tabs.tsx. */
export type ListTab = 'upcoming' | 'past' | 'cancelled' | 'waitlist';
export const isListTab = (t: Tab): t is ListTab => t === 'upcoming' || t === 'past' || t === 'cancelled' || t === 'waitlist';
/** Tabs that show a count badge. */
export const COUNTED_TABS: Tab[] = ['upcoming', 'past', 'cancelled', 'waitlist', 'payments', 'photos', 'travellers'];
export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
export type Selected = { kind: 'booking'; b: MyBooking } | { kind: 'waitlist'; w: MyWaitlistSpot } | null;

/** One traveller's details, as given to our team (de-duplicated across bookings). */
export interface Person {
  key: string;
  full_name: string;
  phone: string;
  email: string;
  age: number | null;
  city: string | null;
  emergency_contact: string | null;
  trips: string[];
}

/** What the page hands to the desktop and phone layouts, so both draw from the same data. */
export interface ViewProps {
  user: User;
  data: MyBookingsData | null;
  /** Every booking, cancelled ones included. */
  bookings: MyBooking[];
  profile: MyProfile;
  updateProfile: (patch: Partial<ProfileData>) => Promise<boolean>;
  onShowGuide: () => void;
  failed: boolean;
  onRetry: () => void;
  tab: Tab;
  setTab: (t: Tab) => void;
  /** Phones only: true while the Profile menu is showing (no section has been picked). */
  atMenu: boolean;
  toMenu: () => void;
  lists: { upcoming: MyBooking[]; past: MyBooking[]; cancelled: MyBooking[] };
  waitlist: MyWaitlistSpot[];
  people: Person[];
  counts: Record<Tab, number>;
  nothingAtAll: boolean;
  dueSoon: MyBooking[];
  overdueCount: number;
  onOpen: (s: Exclude<Selected, null>) => void;
  signOut: () => void;
  /** WhatsApp message drafted for the tab that is open (see whatsAppDraftFor). */
  whatsAppMessage: string;
}

export const TAB_LABEL: Record<Tab, string> = {
  upcoming: 'Upcoming',
  past: 'Past',
  cancelled: 'Cancelled',
  waitlist: 'Waitlist',
  payments: 'Payments',
  photos: 'Photos',
  travellers: 'Travellers',
  rewards: 'Refer & earn',
  details: 'Profile',
  notifications: 'Notifications',
};
export const TAB_ORDER: Tab[] = ['upcoming', 'past', 'cancelled', 'waitlist', 'payments', 'photos', 'travellers', 'details'];

export const EMPTY_COPY: Record<ListTab, string> = {
  upcoming: 'No upcoming trips yet.',
  past: 'No past trips yet.',
  cancelled: 'No cancelled bookings.',
  waitlist: "You're not on any waitlist.",
};

const STAGE_LABEL: Record<string, string> = {
  advance_pending: 'Awaiting booking amount',
  advance_paid: 'Booking amount paid',
  confirmed: 'Confirmed',
  balance_pending: 'Balance pending',
  fully_paid: 'Fully paid',
  checked_in: 'Checked in',
  completed: 'Trip completed',
};

export const PAYMENT_LABEL: Record<MyPayment['payment_type'], string> = {
  booking_amount: 'Booking amount',
  advance: 'Advance',
  installment: 'Instalment',
  balance: 'Balance',
  full_payment: 'Full payment',
  addon: 'Add-on',
  refund: 'Refund',
};

const todayIso = () => new Date().toISOString().slice(0, 10);
export const isInFuture = (iso: string) => new Date(iso).getTime() > Date.now();
export const money = (n: number | null | undefined) => formatPrice(Number(n) || 0);
export const isCancelled = (b: MyBooking) => b.booking_state === 'cancelled' || !!b.cancelled_at;
export const isPast = (b: MyBooking) => b.trip_kind === 'completed' || (!!b.start_date && b.start_date < todayIso());
export const balanceOf = (b: MyBooking) => Math.max((Number(b.total_amount) || 0) - (Number(b.amount_paid) || 0), 0);
export const isOverdue = (b: MyBooking) =>
  !isCancelled(b) && !isPast(b) && balanceOf(b) > 0 && !!b.balance_due_date && b.balance_due_date < todayIso();
/** Upcoming, not cancelled: the bookings that still have things to do (pay, download, travel). */
export const isActiveUpcoming = (b: MyBooking) => !isCancelled(b) && !isPast(b);

export const dateLine = (b: { start_date: string | null; end_date?: string | null }) =>
  b.start_date
    ? `${formatDate(b.start_date, { month: 'short' })}${b.end_date && b.end_date !== b.start_date ? ` – ${formatDate(b.end_date, { month: 'short' })}` : ''}`
    : 'Date to be confirmed';

export function statusOf(b: MyBooking): { tone: Tone; label: string } {
  if (isCancelled(b)) return { tone: 'danger', label: 'Cancelled' };
  if (b.is_no_show) return { tone: 'neutral', label: 'Did not travel' };
  if (isPast(b)) return { tone: 'neutral', label: 'Trip completed' };
  if (isOverdue(b)) return { tone: 'danger', label: 'Balance overdue' };
  if (balanceOf(b) <= 0 && (Number(b.total_amount) || 0) > 0) return { tone: 'success', label: 'Fully paid' };
  return { tone: 'info', label: STAGE_LABEL[b.journey_stage] ?? 'Booked' };
}

export function balanceMessage(b: MyBooking): string {
  return `Hi! I'd like to pay the balance of ${money(balanceOf(b))} for ${b.trip_title ?? 'my trip'}${b.booking_id ? ` (booking ${b.booking_id})` : ''}.`;
}

/** Name shown in the greeting: the name on the newest booking (so an approved change shows up), else the name
 *  saved on the account, else the Google name, else the part of the email before the "@" (never the whole address). */
export function greetingName(people: Person[], profile: MyProfile, user: User): string {
  const meta = (user.user_metadata ?? {}) as { full_name?: string; name?: string };
  const google = (meta.full_name || meta.name || '').trim();
  const email = user.email;
  return people[0]?.full_name?.trim() || profile.data.contact?.name?.trim() || google || (email ? email.split('@')[0] : '') || 'Traveller';
}

export const initialsOf = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';

/** Everyone who appears on these bookings, once each (same name + phone = same person), newest details first. */
export function peopleFrom(bookings: MyBooking[]): Person[] {
  const map = new Map<string, Person>();
  const newestFirst = [...bookings].sort((a, b) => (b.booked_on ?? '').localeCompare(a.booked_on ?? ''));
  for (const b of newestFirst) {
    const key = `${b.full_name.trim().toLowerCase()}|${(b.phone ?? '').replace(/\D/g, '')}`;
    const title = b.trip_title ?? 'Ulaa trip';
    const existing = map.get(key);
    if (existing) {
      if (!existing.trips.includes(title)) existing.trips.push(title);
      continue;
    }
    map.set(key, {
      key,
      full_name: b.full_name,
      phone: b.phone,
      email: b.email,
      age: b.age,
      city: b.city,
      emergency_contact: b.emergency_contact,
      trips: [title],
    });
  }
  return [...map.values()];
}

/** The WhatsApp message drafted for each tab, so one tap opens a chat that already says what the customer needs.
 *  It names the person and, where it helps, the trip, booking ID or amount, so our team doesn't have to ask. */
export function whatsAppDraftFor(tab: Tab, ctx: { name: string; upcoming: MyBooking[]; past: MyBooking[]; cancelled: MyBooking[]; waitlist: MyWaitlistSpot[]; referralCode?: string | null }): string {
  const who = ctx.name.trim() ? `Hi Ulaa team! This is ${ctx.name.trim()}.` : 'Hi Ulaa team!';
  const trip = (b: MyBooking) => `${b.trip_title ?? 'my trip'}${b.booking_id ? ` (booking ${b.booking_id})` : ''}`;
  const one = (list: MyBooking[]) => (list.length === 1 ? trip(list[0]) : null);
  switch (tab) {
    case 'upcoming': {
      const t = one(ctx.upcoming);
      return t ? `${who} I have a question about my upcoming trip: ${t}.` : `${who} I have a question about my upcoming trips.`;
    }
    case 'past': {
      const t = one(ctx.past);
      return t ? `${who} I have a question about my past trip: ${t}.` : `${who} I have a question about one of my past trips.`;
    }
    case 'cancelled': {
      const t = one(ctx.cancelled);
      return t ? `${who} I'd like to know about the refund and status of my cancelled booking: ${t}.` : `${who} I'd like to know about the refund and status of my cancelled booking.`;
    }
    case 'waitlist': {
      const w = ctx.waitlist.length === 1 ? ctx.waitlist[0] : null;
      return w ? `${who} I'm on the waitlist for ${w.trip_title ?? 'a trip'}. Could you tell me if a seat is likely to open up?` : `${who} I'm on the waitlist for a trip. Could you tell me if a seat is likely to open up?`;
    }
    case 'payments': {
      const due = ctx.upcoming.filter((b) => balanceOf(b) > 0);
      if (due.length === 1) return `${who} I need help with a payment for ${trip(due[0])}. The balance shown is ${money(balanceOf(due[0]))}.`;
      return `${who} I need help with a payment or an invoice for my booking.`;
    }
    case 'photos': return `${who} I'd like to ask about the photos from my trip.`;
    case 'travellers': return `${who} I need help with the travellers saved on my account (family or friends I book with).`;
    case 'rewards': return `${who} I have a question about Refer & earn${ctx.referralCode ? `. My code is ${ctx.referralCode}` : ''}.`;
    case 'details': return `${who} I'd like to change a detail on my profile or booking. Could you help?`;
    case 'notifications': return `${who} I have a question about the reminders and updates I receive.`;
    default: return `${who} I need help with my account.`;
  }
}
