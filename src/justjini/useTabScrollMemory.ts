import { useLayoutEffect } from 'react';
import { scrollToInstant } from '../utils/scroll';

const keyFor = (tab: string) => `jini:scrollY:${tab}`;

/** Each Just Jini tab remembers its own scroll position, across tab switches and reloads. */
export function useTabScrollMemory(tab: string) {
  useLayoutEffect(() => {
    // Stops the browser's own restore from competing with this one after a reload.
    window.history.scrollRestoration = 'manual';
    const root = document.documentElement;
    let saved = 0;
    try { saved = Number(sessionStorage.getItem(keyFor(tab))) || 0; } catch { /* storage unavailable */ }

    let restoring = true;
    let frame = 0;
    // Tells the tab bar that this jump isn't the user scrolling, so it stays visible.
    root.dataset.restoring = '1';
    const finish = () => {
      restoring = false;
      cancelAnimationFrame(frame);
      delete root.dataset.restoring;
    };

    // The tab's content may still be loading, so wait until the page is tall enough.
    const deadline = performance.now() + 5000;
    const restore = () => {
      const reachable = root.scrollHeight - window.innerHeight >= saved;
      scrollToInstant(saved);
      if (reachable || performance.now() > deadline) {
        // Two frames, so the scroll event from the jump is over first.
        frame = requestAnimationFrame(() => { frame = requestAnimationFrame(finish); });
      } else {
        frame = requestAnimationFrame(restore);
      }
    };
    restore();

    const onScroll = () => {
      if (restoring) return;
      try { sessionStorage.setItem(keyFor(tab), String(window.scrollY)); } catch { /* storage unavailable */ }
    };
    // Any input from the user wins over a restore still in progress.
    const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    window.addEventListener('scroll', onScroll, { passive: true });
    inputs.forEach(e => window.addEventListener(e, finish, { passive: true }));
    return () => {
      finish();
      window.removeEventListener('scroll', onScroll);
      inputs.forEach(e => window.removeEventListener(e, finish));
    };
  }, [tab]);
}
