import { useLayoutEffect, useState, type RefObject } from 'react';

const GAP = 8; // px between chips (Tailwind gap-2)

/** Order in which to render natural-width chips so rows have as little empty space as
 *  possible: when the next chip doesn't fit on the current row, a shorter chip further
 *  down the list is moved up into the gap. The original order is kept as much as it can be.
 *  `extra` is the chip's width apart from its text (icon, gap and padding, in px). */
export function usePackedOrder(containerRef: RefObject<HTMLElement | null>, labels: string[], extra: number): number[] {
  const identity = labels.map((_, i) => i);
  const [order, setOrder] = useState<number[]>(identity);
  const key = labels.join('\u0000');

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return;

    const pack = () => {
      const width = el.clientWidth;
      if (!width) return;
      ctx.font = `500 14px ${getComputedStyle(el).fontFamily}`;
      const widths = labels.map(l => Math.ceil(ctx.measureText(l).width) + extra);
      const left = labels.map((_, i) => i);
      const result: number[] = [];
      while (left.length) {
        let used = widths[left[0]];
        result.push(left.shift()!);
        for (let k = 0; k < left.length; ) {
          if (used + GAP + widths[left[k]] <= width) {
            used += GAP + widths[left[k]];
            result.push(left.splice(k, 1)[0]);
          } else k++;
        }
      }
      setOrder(prev => (prev.length === result.length && prev.every((v, i) => v === result[i]) ? prev : result));
    };

    pack();
    const ro = new ResizeObserver(pack);
    ro.observe(el);
    void document.fonts?.ready.then(pack);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, extra, containerRef]);

  return order.length === labels.length ? order : identity;
}
