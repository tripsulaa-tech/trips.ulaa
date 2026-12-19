import { useRef, type TouchEvent } from 'react';
import { haptic } from './haptics';

const LONG_PRESS_MS = 450;

/** Press and hold (about half a second) without moving: fires once and swallows the tap that follows.
 *  Spread the result onto the element. Scrolling or moving the finger cancels it. */
export function useLongPress(onLong: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const clear = () => { window.clearTimeout(timer.current); origin.current = null; };
  return {
    onTouchStart: (e: TouchEvent) => {
      const t = e.touches[0];
      origin.current = { x: t.clientX, y: t.clientY };
      fired.current = false;
      timer.current = window.setTimeout(() => { fired.current = true; haptic('heavy'); onLong(); }, LONG_PRESS_MS);
    },
    onTouchMove: (e: TouchEvent) => {
      const o = origin.current;
      if (!o) return;
      const t = e.touches[0];
      if (Math.hypot(t.clientX - o.x, t.clientY - o.y) > 10) clear();
    },
    onTouchEnd: clear,
    onTouchCancel: clear,
    // Stops the phone's own "save image / copy" menu from popping up over ours.
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClickCapture: (e: { preventDefault: () => void; stopPropagation: () => void }) => {
      if (fired.current) { fired.current = false; e.preventDefault(); e.stopPropagation(); }
    },
  };
}
