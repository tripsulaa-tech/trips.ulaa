import { useEffect, useState } from 'react';

/** Scrolling down slides the bar away, scrolling up (or reaching the very top / bottom) brings it back. */
export function useHideOnScroll(resetKey: string): boolean {
  const [hidden, setHidden] = useState(false);

  // A new page always starts with the bar showing.
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setHidden(false);
  }

  useEffect(() => {
    // Most pages scroll the window. Fixed-height editors scroll their own box, marked data-scroll-root.
    const lasts = new WeakMap<object, number>();
    let frame = 0;
    let box: HTMLElement | null = null;
    const update = () => {
      frame = 0;
      const key: object = box ?? window;
      const y = Math.max(0, box ? box.scrollTop : window.scrollY);
      const max = box ? box.scrollHeight - box.clientHeight : document.documentElement.scrollHeight - window.innerHeight;
      const last = lasts.get(key) ?? 0;
      // A restored scroll position is a jump, not the user scrolling.
      if (document.documentElement.dataset.restoring) { lasts.set(key, y); return; }
      const delta = y - last;
      if (y <= 8 || y >= max - 8) setHidden(false); // top, or bottom of the page (also covers rubber-banding)
      // A box grows when the bar goes, so near its end hiding would bounce the scroll back and flicker.
      else if (delta > 6 && (!box || max - y > 120)) setHidden(true);
      else if (delta < -6) setHidden(false);
      if (Math.abs(delta) > 6 || y <= 8) lasts.set(key, y);
    };
    const onScroll = (e: Event) => {
      const target = e.target;
      if (target === document) box = null;
      else if (target instanceof HTMLElement && target.hasAttribute('data-scroll-root')) box = target;
      else return; // lists, sheets and sideways rows do not move the bar
      if (!frame) frame = requestAnimationFrame(update);
    };
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => { document.removeEventListener('scroll', onScroll, { capture: true }); if (frame) cancelAnimationFrame(frame); };
  }, []);

  // Lets the floating buttons (WhatsApp, back to top) drop down into the freed space.
  useEffect(() => {
    document.body.classList.toggle('nav-hidden', hidden);
    return () => document.body.classList.remove('nav-hidden');
  }, [hidden]);

  return hidden;
}
