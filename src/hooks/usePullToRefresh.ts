import { useEffect, useRef, useState } from 'react';
import { haptic } from '../components/ui/haptics';

const TRIGGER_PX = 70;
const MAX_PX = 110;

/** Installed app (home-screen) mode: there the browser has no pull-to-refresh of its own. */
const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

/**
 * Pull down from the very top of the page to reload it, like any app. Only active in the installed app (a normal
 * browser already reloads on pull) and only while `enabled`. Returns how far the pull is, and whether it is refreshing.
 */
export function usePullToRefresh(onRefresh: () => Promise<unknown>, enabled: boolean): { pull: number; refreshing: boolean } {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useRef(onRefresh);
  useEffect(() => { refresh.current = onRefresh; });

  useEffect(() => {
    if (!enabled || !isStandalone()) return;
    let startY: number | null = null;
    let dist = 0;

    const onStart = (e: TouchEvent) => {
      const open = document.body.style.overflow === 'hidden' || document.querySelector('[role="dialog"]');
      startY = window.scrollY <= 0 && e.touches.length === 1 && !open ? e.touches[0].clientY : null;
      dist = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (startY === null) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || window.scrollY > 0) { dist = 0; setPull(0); return; }
      const next = Math.min(MAX_PX, dy * 0.5); // resistance: the page follows the finger at half speed
      if (dist < TRIGGER_PX && next >= TRIGGER_PX) haptic('tick');
      dist = next;
      setPull(next);
    };
    const onEnd = () => {
      if (startY === null) return;
      startY = null;
      if (dist >= TRIGGER_PX) {
        setRefreshing(true);
        setPull(TRIGGER_PX * 0.7);
        void refresh.current().finally(() => { setRefreshing(false); setPull(0); });
      } else setPull(0);
      dist = 0;
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, [enabled]);

  return { pull, refreshing };
}
