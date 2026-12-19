import { getCustomerSupabase } from '../customerSupabase';
import type { CoverImageCrop } from '../../types/types-index';

/** One payment or refund on a booking, as the customer sees it. */
export interface MyPayment {
  id: string;
  amount: number;
  payment_type: 'booking_amount' | 'balance' | 'installment' | 'refund' | 'full_payment' | 'advance' | 'addon';
  payment_method: string | null;
  /** 'pending' = an invoice has been raised but not collected yet. */
  status: 'paid' | 'pending';
  paid_at: string;
  invoice_number: string | null;
  /** Bank / UPI reference, as printed on our invoice. */
  utr_number?: string | null;
  /** Only set for add-on payments: the add-on's name. */
  notes?: string | null;
}

export interface MyBooking {
  id: string;
  booking_id: string | null;
  /** What the customer gave our team for this booking. */
  full_name: string;
  phone: string;
  email: string;
  age: number | null;
  city: string | null;
  emergency_contact: string | null;
  trip_id: string | null;
  trip_title: string | null;
  trip_slug: string | null;
  trip_kind: 'upcoming' | 'completed' | 'unknown';
  destination: string | null;
  cover_image: string | null;
  cover_image_crop: CoverImageCrop | null;
  start_date: string | null;
  end_date: string | null;
  meeting_point: string | null;
  meeting_time: string | null;
  trip_status: string | null;
  album_published: boolean;
  batch: string | null;
  package_type: string | null;
  group_size: number | null;
  journey_stage: string;
  booking_state: string | null;
  is_no_show: boolean | null;
  total_amount: number | null;
  amount_paid: number;
  refund_amount: number;
  balance_due_date: string | null;
  discount_amount?: number | null;
  discount_reason?: string | null;
  package_name?: string | null;
  cancelled_at: string | null;
  booked_on: string;
  payments: MyPayment[];
}

export interface MyWaitlistSpot {
  id: string;
  trip_id: string;
  trip_title: string | null;
  trip_slug: string | null;
  start_date: string | null;
  cover_image: string | null;
  cover_image_crop: CoverImageCrop | null;
  status: 'waiting' | 'notified';
  offer_expiry: string | null;
  joined_on: string;
  position: number;
}

export interface MyBookingsData {
  bookings: MyBooking[];
  waitlist: MyWaitlistSpot[];
}

/**
 * The signed-in customer's own trips, payments and waitlist spots. The database function
 * my_bookings() decides who is asking from the login itself, so there is nothing to pass in
 * and no way to ask for someone else's data. Uses the customer client, never the staff one.
 */
export async function fetchMyBookings(): Promise<MyBookingsData> {
  const { data, error } = await getCustomerSupabase().rpc('my_bookings');
  if (error) throw error;
  const d = (data ?? {}) as Partial<MyBookingsData>;
  return { bookings: d.bookings ?? [], waitlist: d.waitlist ?? [] };
}
