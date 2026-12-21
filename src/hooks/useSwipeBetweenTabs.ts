import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { haptic } from '../components/ui/haptics';
import { tabIndexOf, tabPath } from '../utils/navDirection';
import { BOTTOM_NAV_ITEMS } from '../constants/bottomNav';

const MIN_DX = 90;      // px the finger must travel sideways
const MAX_MS = 600;     // ...quickly enough to be a flick, not a slow drag
const EDGE_GUARD = 24;  // ignore swipes that start at the very screen edge (the phone's own back gesture)

/** True when something under the finger already uses sideways movement (a carousel, a scrolling row, a field, a dialog). */
export function busyHorizontally(el: HTMLElement | null): boolean {
  if (document.body.classList.contains('fullscreen-modal-open')) return true;
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
    if (n.hasAttribute('data-no-swipe') || n.getAttribute('role') === 'dialog') return true;
    const tag = n.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || n.isContentEditable) return true;
    if (n.scrollWidth > n.clientWidth + 2) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
  }
  return false;
}

/**
 * Phones: flick left or right anywhere on a main page (Upcoming, Journey, Home, Contact, Sign in) to move to the
 * neighbouring bottom-bar tab. The account page keeps its own swipe between its sections, so it is left out.
 */
export function useSwipeBetweenTabs(): void {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useCustomerAuth();
  const signedIn = !!user;

  useEffect(() => {
    // Only on the exact tab pages (not trip details etc.), and never on the account.
    const index = tabIndexOf(pathname);
    const isTabRoot = BOTTOM_NAV_ITEMS.some((_, i) => i === index && tabPath(i, signedIn) === pathname);
    if (!isTabRoot || pathname === '/me' || !window.matchMedia('(max-width: 1023px)').matches) return;

    let start: { x: number; y: number; t: number } | null = null;

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (e.touches.length !== 1 || t.clientX < EDGE_GUARD || t.clientX > window.innerWidth - EDGE_GUARD || busyHorizontally(e.target as HTMLElement)) { start = null; return; }
      start = { x: t.clientX, y: t.clientY, t: Date.now() };
    };
    const onEnd = (e: TouchEvent) => {
      const s = start;
      start = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < MIN_DX || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - s.t > MAX_MS) return;
      if (window.getSelection()?.toString()) return;
      const target = tabPath(index + (dx < 0 ? 1 : -1), signedIn);
      if (!target) return;
      haptic('select');
      navigate(target);
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchend', onEnd);
    };
  }, [pathname, signedIn, navigate]);
}
