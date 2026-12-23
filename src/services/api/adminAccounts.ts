import { supabase } from '../supabase';

/** A customer who signed in on the website (staff logins are left out by the database). */
export interface CustomerAccount {
  user_id: string;
  email: string;
  full_name: string | null;
  provider: string;
  created_at: string;
  last_sign_in_at: string | null;
  confirmed: boolean;
  /** Real bookings under this email. */
  booking_count: number;
  /** Enquiries under this email that never became a booking. */
  enquiry_count: number;
  waitlist_count: number;
  amount_paid: number;
  has_profile: boolean;
  /** Name on their latest booking (may differ from the Google name). Null until the migration add_contact_change_requests.sql is run. */
  booking_name?: string | null;
  /** Trips they have booked, newest first. */
  trips?: { trip_title: string | null; booking_id: string | null }[];
}

export type ChangeRequestStatus = 'open' | 'done' | 'rejected';
export type ChangeRequestField = 'name' | 'phone' | 'email' | 'emergency_contact' | 'city' | 'age' | 'other';

export interface ChangeRequest {
  id: string;
  status: ChangeRequestStatus;
  field: ChangeRequestField;
  new_value: string;
  note: string | null;
  created_at: string;
  enquiry_id: string | null;
  booking_id: string | null;
  trip_title: string | null;
  customer_name: string | null;
  customer_email: string | null;
  /** What the booking holds now for this field (null for "other"). */
  current_value: string | null;
}

export async function fetchCustomerAccounts(): Promise<CustomerAccount[]> {
  const { data, error } = await supabase.rpc('admin_list_customer_accounts');
  if (error) throw error;
  return (data ?? []) as CustomerAccount[];
}

/** Deletes the website login only; bookings and payments stay. */
export async function deleteCustomerAccount(userId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_customer_account', { p_user_id: userId });
  if (error) throw new Error(error.message);
}

export async function fetchChangeRequests(status: ChangeRequestStatus | 'all'): Promise<ChangeRequest[]> {
  const { data, error } = await supabase.rpc('admin_list_change_requests', { p_status: status });
  if (error) throw error;
  return (data ?? []) as ChangeRequest[];
}

/** `apply` also writes the new value onto the booking; without it the request is only closed. */
export async function resolveChangeRequest(id: string, status: 'done' | 'rejected', apply: boolean): Promise<void> {
  const { error } = await supabase.rpc('admin_resolve_change_request', { p_id: id, p_status: status, p_apply: apply });
  if (error) throw error;
}
