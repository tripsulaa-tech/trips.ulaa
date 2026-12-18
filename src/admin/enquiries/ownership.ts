import { useEffect, useState } from 'react';
import { onLiveChange } from '../../services/liveSync';
import { supabase } from '../../services/supabase';
import type { Enquiry } from '../../types/types-index';
import { logActivityOnce } from '../../services/api/enquiries/activity';

export interface Ownership { handler: string | null; mine: boolean; seller: string | null; pending: boolean; claim_mine: boolean; coded?: boolean }
type Row = Ownership & { id: string; at: number };

// Rows are fetched in one batched call per tick and re-fetched when older than 30s.
const cache = new Map<string, Row>();
const subs = new Set<() => void>();
let queue = new Set<string>();
let scheduled = false;

// Live: while anything is showing an owner, one shared listener re-reads every lead we hold the
// moment anyone takes, claims or decides one (the "referrals" change signal), so Admin, Sales and
// the customer page always agree on who owns a lead. The old value stays on screen until the new
// one arrives, so nothing flickers.
let offLive: (() => void) | null = null;
function watchLive() {
  if (offLive) return;
  offLive = onLiveChange(['referrals'], () => { for (const id of [...cache.keys()]) schedule(id); });
}
function unwatchLive() {
  if (subs.size > 0 || !offLive) return;
  offLive();
  offLive = null;
}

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
    watchLive();
    return () => { subs.delete(f); unwatchLive(); };
  }, []);
  useEffect(() => {
    const row = id ? cache.get(id) : undefined;
    if (id && (!row || Date.now() - row.at > 30000)) schedule(id);
  }, [id]);
  return id ? cache.get(id) : undefined;
}

/** Ownership of many leads at once (one batched call), for filters like "Mine" / "Unassigned" on the enquiries list. */
export function useOwnershipMap(ids: string[]): (id: string) => Ownership | undefined {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick(n => n + 1);
    subs.add(f);
    watchLive();
    return () => { subs.delete(f); unwatchLive(); };
  }, []);
  const key = ids.join(',');
  useEffect(() => {
    for (const id of ids) {
      const row = cache.get(id);
      if (!row || Date.now() - row.at > 30000) schedule(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the set of ids changes
  }, [key]);
  return (id: string) => cache.get(id);
}

export async function takeEnquiry(id: string) {
  const { error } = await supabase.rpc('sales_take', { p_id: id });
  if (error) throw new Error(error.message);
  // The timeline stamps who did it (name + role) from the signed-in user.
  await logActivityOnce(id, 'Handler assigned', 'Took this enquiry as handler', r => /handler|took|assign/i.test(r.action));
  cache.delete(id);
  schedule(id);
}

export const CLAIM_SOURCES = ['Instagram DM', 'WhatsApp message', 'Phone call', 'Friend or family referral', 'Met in person or at an event', 'Past traveller', 'Social media post or story', 'Other'];
export interface ClaimInput { source: string; note: string }

export async function claimEnquiry(id: string, c: ClaimInput) {
  const p_note = [c.source, c.note.trim()].filter(Boolean).join(' · ');
  const { error } = await supabase.rpc('sales_action', { p_id: id, p_action: 'Claim', p_note });
  if (error) throw new Error(error.message);
  await logActivityOnce(id, 'Referral credit claimed', (p_note || 'Sent for admin review') + ' · awaiting admin approval', r => /claim/i.test(r.action));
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


export interface TeamMember { user_id: string; name: string; enabled: boolean }
let teamPromise: Promise<TeamMember[]> | null = null;

/** Active salespeople, loaded once (admin only). Used by the "assign to" picker in the enquiries table. */
export function loadTeam(): Promise<TeamMember[]> {
  teamPromise ??= Promise.resolve(supabase.rpc('sales_hub')).then(({ data }) =>
    (((data as { team?: TeamMember[] } | null)?.team) ?? []).filter(t => t.enabled),
  ).catch(() => { teamPromise = null; return [] as TeamMember[]; });
  return teamPromise;
}

export function useTeam(enabled: boolean): TeamMember[] {
  const [team, setTeam] = useState<TeamMember[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void loadTeam().then(t => { if (live) setTeam(t); });
    return () => { live = false; };
  }, [enabled]);
  return team;
}

/** Admin: hand an enquiry to a salesperson, or pass null to send it back to the unassigned queue. */
export async function assignEnquiry(id: string, userId: string | null) {
  const { error } = await supabase.rpc('sales_action', { p_id: id, p_action: 'Assign handler', p_note: userId ? 'Assigned from Enquiries' : 'Moved back to the unassigned queue', p_user: userId });
  if (error) throw new Error(error.message);
  await logActivityOnce(id, userId ? 'Handler assigned' : 'Handler removed', userId ? 'Handed to a salesperson' : 'Sent back to the unassigned queue', r => /handler|assign/i.test(r.action));
  cache.delete(id);
  schedule(id);
}
