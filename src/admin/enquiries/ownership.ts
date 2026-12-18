import { useEffect, useState } from 'react';
import { supabase } from '../../services/supabase';

export interface Ownership { handler: string | null; mine: boolean; seller: string | null; pending: boolean; claim_mine: boolean }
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
export const CLAIM_WHEN = ['Today', 'Yesterday', 'This week', 'Earlier'];
export interface ClaimInput { source: string; when: string; note: string }

export async function claimEnquiry(id: string, c: ClaimInput) {
  const p_note = [c.source, c.when, c.note.trim()].filter(Boolean).join(' · ');
  const { error } = await supabase.rpc('sales_action', { p_id: id, p_action: 'Claim', p_note });
  if (error) throw new Error(error.message);
  cache.delete(id);
  schedule(id);
}
