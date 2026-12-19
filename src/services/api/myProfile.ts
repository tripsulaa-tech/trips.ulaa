import { getCustomerSupabase } from '../customerSupabase';

/** A person the customer saved (or that appeared on an earlier booking) so they can rebook faster. */
export interface SavedTraveller {
  id: string;
  full_name: string;
  age: string;
  phone: string;
  email: string;
  city: string;
  emergency_contact: string;
}

export interface NotifyPrefs {
  payments: boolean;
  tripUpdates: boolean;
  offers: boolean;
  channel: 'whatsapp' | 'email' | 'both';
}

export interface ContactPrefs {
  name?: string;
  age?: string;
  city?: string;
  phone: string;
  email: string;
  emergency_contact: string;
}

/** Everything the customer keeps on their own account (stored as one JSON document). */
export interface ProfileData {
  contact?: ContactPrefs;
  travellers?: SavedTraveller[];
  notify?: NotifyPrefs;
  /** Profile photo (small WebP on our Cloudflare image service). Shown in the bottom bar and on the account page. */
  avatar_url?: string | null;
  /** booking row id -> ids of the checklist items they have ticked */
  docs?: Record<string, string[]>;
}

export interface MyProfile {
  data: ProfileData;
  referral_code: string | null;
  /** Rupees of referral reward our team has granted. */
  referral_credits: number;
}

export const EMPTY_PROFILE: MyProfile = { data: {}, referral_code: null, referral_credits: 0 };

export const DEFAULT_NOTIFY: NotifyPrefs = { payments: true, tripUpdates: true, offers: false, channel: 'whatsapp' };

/** Run supabase/migration/add_customer_profile.sql once, or these calls fail and the page shows defaults. */
export async function fetchMyProfile(): Promise<MyProfile> {
  const { data, error } = await getCustomerSupabase().rpc('my_profile');
  if (error) throw error;
  const d = (data ?? {}) as Partial<MyProfile>;
  return {
    data: d.data ?? {},
    referral_code: d.referral_code ?? null,
    referral_credits: Number(d.referral_credits) || 0,
  };
}

export async function saveMyProfile(data: ProfileData): Promise<void> {
  const { error } = await getCustomerSupabase().rpc('save_my_profile', { p_data: data });
  if (error) throw error;
}

export type ChangeField = 'name' | 'age' | 'phone' | 'email' | 'emergency_contact' | 'city' | 'other';

/** Sends a note to our team asking to change a detail on a booking. Never edits the booking itself. */
export async function requestBookingChange(enquiryId: string, field: ChangeField, newValue: string, note: string): Promise<void> {
  const { error } = await getCustomerSupabase().rpc('request_booking_change', {
    p_enquiry_id: enquiryId, p_field: field, p_new_value: newValue, p_note: note || null,
  });
  if (error) throw error;
}

/** Sends every edited detail to our team in one go, for one or more upcoming bookings. Never edits a booking itself. */
export async function requestBookingChanges(enquiryIds: string[], changes: { field: Exclude<ChangeField, 'other'>; value: string }[]): Promise<void> {
  const { error } = await getCustomerSupabase().rpc('request_booking_changes', {
    p_enquiry_ids: enquiryIds, p_changes: changes, p_note: null,
  });
  if (error) throw error;
}

/** For a customer with no booking yet: sends the details they typed to our team. Nothing is edited anywhere; our team reviews it under Change requests. */
export async function requestProfileChanges(changes: { field: Exclude<ChangeField, 'other'>; value: string }[]): Promise<void> {
  const { error } = await getCustomerSupabase().rpc('request_profile_changes', { p_changes: changes, p_note: null });
  if (error) throw error;
}

/** A change request our team has handled and the customer has not seen yet. */
export interface ChangeUpdate {
  id: string;
  enquiry_id: string | null;
  field: ChangeField;
  status: 'done' | 'rejected';
  /** True when the team wrote the new value onto the booking (not just closed the request). */
  applied: boolean;
  trip_title: string | null;
  resolved_at: string | null;
}

/** Outcomes of the customer's change requests that they haven't seen yet (drives the account badge and toast). */
export async function fetchMyChangeUpdates(): Promise<ChangeUpdate[]> {
  const { data, error } = await getCustomerSupabase().rpc('my_change_updates');
  if (error) throw error;
  return (data ?? []) as ChangeUpdate[];
}

export async function markChangeUpdatesSeen(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await getCustomerSupabase().rpc('mark_my_change_updates_seen', { p_ids: ids });
  if (error) throw error;
}
