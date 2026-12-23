import { useSyncExternalStore } from 'react';
import { getSiteContent } from '../services/api/siteContent';
import { subscribeToTable } from '../services/realtime';

/** auto = 1 December to 6 January. */
export type ChristmasMode = 'auto' | 'on' | 'off';
export const CHRISTMAS_KEY = 'christmas_theme';
const CACHE = 'ulaa:christmas';

export function isChristmasSeason(d = new Date()) {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
}

const clean = (v: unknown): ChristmasMode => (v === 'on' || v === 'off' ? v : 'auto');

function readCache(): ChristmasMode {
  try { return clean(window.localStorage.getItem(CACHE)); } catch { return 'auto'; }
}

let mode: ChristmasMode = typeof window === 'undefined' ? 'auto' : readCache();
const listeners = new Set<() => void>();
let unsubscribe: (() => void) | null = null;

/** Also used by the admin page so a save shows straight away. */
export function applyChristmasMode(next: ChristmasMode) {
  if (next === mode) return;
  mode = next;
  try { window.localStorage.setItem(CACHE, next); } catch { /* storage unavailable */ }
  listeners.forEach(l => l());
}

async function refresh() {
  try {
    const saved = await getSiteContent<{ mode?: unknown }>(CHRISTMAS_KEY);
    applyChristmasMode(clean(saved?.mode));
  } catch { /* keep the cached choice */ }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    void refresh();
    unsubscribe = subscribeToTable('site_content', () => void refresh(), `key=eq.${CHRISTMAS_KEY}`);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { unsubscribe?.(); unsubscribe = null; }
  };
}

export function useChristmasMode() {
  return useSyncExternalStore(subscribe, () => mode, () => mode);
}

export function useChristmas() {
  const m = useChristmasMode();
  return m === 'on' || (m === 'auto' && isChristmasSeason());
}
