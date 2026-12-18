import { useEffect, useState } from 'react';
import { supabase } from '../../services/supabase';
import type { Enquiry } from '../../types/types-index';

export interface Ownership { handler: string | null; mine: boolean; seller: string | null; pending: boolean; claim_mine: boolean; coded?: boolean }
type Row = Ownership & { id: string; at: number };

// Rows are fetched in one batched call per tick and re-fetched when older than 30s.
const cache = new Map<string, Row>();
const subs = new Set<() => void>();
let queue = new Set<string>();
let scheduled = false;

function schedule(id: string) {
  queue.add(id);
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(async () => {
    const ids = [...queue];
    queue = new Set();
    scheduled = false;
    const { data } = await supabase.rpc('enquiry_ownership', { p_ids: ids });
    for (const r of (data ?? []) as Row[]) cache.set(r.id, { ...r, at: Date.now() });
    subs.forEach(f => f());
  });
}

export function useOwnership(id?: string): Ownership | undefined {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick(n => n + 1);
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  useEffect(() => {
    const row = id ? cache.get(id) : undefined;
    if (id && (!row || Date.now() - row.at > 30000)) schedule(id);
  }, [id]);
  return id ? cache.get(id) : undefined;
}

export async function takeEnquiry(id: string) {
  const { error } = await supabase.rpc('sales_take', { p_id: id });
  if (error) throw new Error(error.message);
  cache.delete(id);
  schedule(id);
}

export const CLAIM_SOURCES = ['Instagram DM', 'WhatsApp message', 'Phone call', 'Friend or family referral', 'Met in person or at an event', 'Past traveller', 'Social media post or story', 'Other'];
export interface ClaimInput { source: string; note: string }

export async function claimEnquiry(id: string, c: ClaimInput) {
  const p_note = [c.source, c.note.trim()].filter(Boolean).join(' · ');
  const { error } = await supabase.rpc('sales_action', { p_id: id, p_action: 'Claim', p_note });
  if (error) throw new Error(error.message);
  cache.delete(id);
  schedule(id);
}

/** One rule for "can this salesperson claim the referral?", used by the Log Call Outcome popup and the
 *  customer page so both always agree. Mirrors the checks in the database's sales_action('Claim'). */
export function canClaimReferral(
  sales: boolean,
  e: Pick<Enquiry, 'cancelled_at' | 'is_no_show' | 'journey_stage' | 'trip_id'>,
  state: { seller?: string | null; pending?: boolean; coded?: boolean; paid?: boolean } | undefined,
): boolean {
  // Credit is requested once the traveller has paid in full; the commission itself is worked out after the trip.
  return sales && !!state && !!state.paid && !state.seller && !state.pending && !state.coded
    && !e.cancelled_at && !e.is_no_show && e.journey_stage !== 'not_interested' && !!e.trip_id;
}

/** Fully paid, going by the enquiry's journey. (The database re-checks the actual amounts when a claim is sent.) */
export const isPaidInFull = (e: Pick<Enquiry, 'journey_stage' | 'booking_status'>) =>
  ['fully_paid', 'checked_in', 'completed'].includes(e.journey_stage) || e.booking_status === 'completed';

export const CLAIM_AFTER_PAYMENT_HINT = 'You can ask for referral credit once this traveller has paid in full.';

/** "Other" needs a short description; every other source stands on its own. */
export const claimInputOk = (source: string, note: string) =>
  !!source && (source !== 'Other' || note.trim().length >= 3);

/** Forget the cached ownership for a lead so every screen re-reads it after a claim or take. */
export function refreshOwnership(id: string) {
  cache.delete(id);
  schedule(id);
}

/** Fired (by the notification bell) whenever a referral claim or decision arrives, so open referral screens refresh without a reload. */
export const REFERRAL_UPDATE_EVENT = 'ulaa-referral-update';
if (typeof window !== 'undefined') {
  // Something changed on a referral: re-read every lead we are holding so the claim prompts stay truthful.
  window.addEventListener(REFERRAL_UPDATE_EVENT, () => { for (const id of [...cache.keys()]) schedule(id); });
}

