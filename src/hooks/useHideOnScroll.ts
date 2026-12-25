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
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      // A restored scroll position is a jump, not the user scrolling.
      if (document.documentElement.dataset.restoring) { last = y; return; }
      const delta = y - last;
      if (y <= 8 || y >= max - 8) setHidden(false); // top, or bottom of the page (also covers rubber-banding)
      else if (delta > 6) setHidden(true);
      else if (delta < -6) setHidden(false);
      if (Math.abs(delta) > 6 || y <= 8) last = y;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);

  // Lets the floating buttons (WhatsApp, back to top) drop down into the freed space.
  useEffect(() => {
    document.body.classList.toggle('nav-hidden', hidden);
    return () => document.body.classList.remove('nav-hidden');
  }, [hidden]);

  return hidden;
}
