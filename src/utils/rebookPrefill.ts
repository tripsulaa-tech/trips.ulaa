import type { BookingFormDraft } from '../types/types-index';
import { MIN_GROUP_SIZE } from './bookingDraft';

/** A person's details handed from the account page to the next booking form the customer opens. */
export interface RebookPerson {
  full_name: string;
  age: string | number | null;
  phone: string;
  email: string;
  city: string | null;
  emergency_contact: string | null;
}

const KEY = 'ulaa-rebook-prefill';
const TTL_MS = 60 * 60 * 1000;

export function setRebookPrefill(p: RebookPerson): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({
      at: Date.now(),
      p: {
        full_name: p.full_name ?? '', age: p.age == null ? '' : String(p.age), phone: p.phone ?? '',
        email: p.email ?? '', city: p.city ?? '', emergency_contact: p.emergency_contact ?? '',
      },
    }));
  } catch { /* private mode: the form simply opens empty */ }
}

/** Reads (does not clear) so React's double render in dev can't lose it; it expires after an hour. */
export function readRebookPrefill(): BookingFormDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const { at, p } = JSON.parse(raw) as { at: number; p: Record<string, string> };
    if (!at || Date.now() - at > TTL_MS) { sessionStorage.removeItem(KEY); return null; }
    return draftFromPerson(p);
  } catch { return null; }
}

/** A booking-form draft holding only a person's contact details. Food choice is left empty on purpose: it changes trip to trip. */
export function draftFromPerson(p: { full_name?: string | null; age?: string | number | null; phone?: string | null; email?: string | null; city?: string | null; emergency_contact?: string | null }): BookingFormDraft {
  return {
    bookingMode: 'solo', groupSize: MIN_GROUP_SIZE, groupVegCount: MIN_GROUP_SIZE, foodPreference: null,
    packageId: null, groupPackageCounts: {},
    full_name: p.full_name ?? '', age: p.age == null ? '' : String(p.age), phone: p.phone ?? '', email: p.email ?? '',
    city: p.city ?? '', emergency_contact: p.emergency_contact ?? '', message: '', terms_accepted: false,
  };
}
