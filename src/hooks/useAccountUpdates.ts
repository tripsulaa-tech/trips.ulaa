import { useSyncExternalStore } from 'react';
import { fetchMyChangeUpdates, markChangeUpdatesSeen, type ChangeUpdate } from '../services/api/myProfile';

/**
 * Things the signed-in customer hasn't looked at yet. Today: outcomes of their change requests.
 * One shared store, so the bottom bar, the top menu and the account page all show the same badge.
 */
let items: ChangeUpdate[] = [];
const subs = new Set<() => void>();
const set = (next: ChangeUpdate[]) => { items = next; subs.forEach((f) => f()); };

/** One badge count per booking (or per account) and outcome, not one per field. */
export function groupUpdates(list: ChangeUpdate[]): { key: string; rows: ChangeUpdate[] }[] {
  const map = new Map<string, ChangeUpdate[]>();
  for (const u of list) {
    // Requests with no booking (a new account) belong to the account itself: group them by when our team handled them.
    const key = `${u.enquiry_id ?? `account:${u.resolved_at ?? u.id}`}|${u.status}|${u.applied}`;
    map.set(key, [...(map.get(key) ?? []), u]);
  }
  return [...map.entries()].map(([key, rows]) => ({ key, rows }));
}

export function useAccountUpdates(): { items: ChangeUpdate[]; count: number } {
  const list = useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => items);
  return { items: list, count: groupUpdates(list).length };
}

export async function refreshAccountUpdates(): Promise<void> {
  try { set(await fetchMyChangeUpdates()); } catch { /* keep what we have; the database function may not be installed yet */ }
}

export function clearAccountUpdates(): void { if (items.length) set([]); }

/** The customer has now seen these: clear them from the badge and the database. */
export async function markAccountUpdatesSeen(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try { await markChangeUpdatesSeen(ids); set(items.filter((u) => !ids.includes(u.id))); } catch { /* try again next visit */ }
}
