import { useEffect, useRef } from 'react';
import { onLiveChange, type LiveTable } from '../services/liveSync';

export interface LiveRefreshOptions {
  /** Safety-net re-read while the tab is visible. Default 30s, `false` turns it off. */
  pollMs?: number | false;
  /** Set false to pause (for example while a form is open that must not be overwritten). */
  enabled?: boolean;
  /** Minimum gap between two re-reads. A change that lands inside it is run right after. Default 400ms. */
  minGapMs?: number;
  /** Coming back to the tab / regaining focus only re-reads if the last read is older than this.
   *  Default 0 (always). The public site uses ~60s so tab-switching never turns into extra traffic. */
  focusStaleMs?: number;
}

/**
 * Keeps a page in sync with changes made anywhere (Admin, Sales or the public
 * site, on any device). `refresh` should quietly re-read the page's data and
 * replace state, without showing a loading spinner.
 *
 * It runs `refresh` when:
 *   - one of `tables` changes (shared Realtime feed, see services/liveSync.ts),
 *   - the live connection comes back after a drop,
 *   - the tab becomes visible / the window gets focus / the device comes online,
 *   - every `pollMs` while visible (covers a project where the live feed is not set up yet).
 *
 * Calls are throttled and never overlap: a change that arrives while a re-read is
 * running triggers exactly one more re-read as soon as it finishes.
 */
export function useLiveRefresh(
  tables: readonly LiveTable[],
  refresh: () => unknown | Promise<unknown>,
  { pollMs = 30_000, enabled = true, minGapMs = 400, focusStaleMs = 0 }: LiveRefreshOptions = {},
) {
  const refreshRef = useRef(refresh);
  useEffect(() => { refreshRef.current = refresh; });

  const key = tables.join(',');
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let running = false;
    let again = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = Date.now(); // the page has just read its data (or is about to)

    const run = async () => {
      if (!alive) return;
      if (running) { again = true; return; }
      running = true;
      last = Date.now();
      try { await refreshRef.current(); } catch { /* the next trigger retries */ }
      running = false;
      if (alive && again) { again = false; schedule(); }
    };
    const schedule = () => {
      if (timer) return;
      const wait = Math.max(0, minGapMs - (Date.now() - last));
      timer = setTimeout(() => { timer = undefined; void run(); }, wait);
    };
    const visibleNow = () => document.visibilityState === 'visible';
    const onVisible = () => { if (visibleNow() && Date.now() - last >= focusStaleMs) schedule(); };

    const off = onLiveChange(key ? (key.split(',') as LiveTable[]) : null, () => schedule());
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    window.addEventListener('online', onVisible);
    const poll = pollMs === false ? undefined : setInterval(() => { if (visibleNow()) schedule(); }, pollMs);

    return () => {
      alive = false;
      off();
      if (timer) clearTimeout(timer);
      if (poll) clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [key, enabled, pollMs, minGapMs, focusStaleMs]);
}

/** Options for pages every visitor sees: rely on the live feed, and only re-read on
 *  focus when the data is over a minute old. No timer. */
export const PUBLIC_LIVE: LiveRefreshOptions = { pollMs: false, focusStaleMs: 60_000 };
