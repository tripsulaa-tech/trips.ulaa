import { useRef, type ReactNode } from 'react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import './home-highlights.css';

/** One swipeable row of compact cards: four across on desktop, with side arrows when there are more. */
export default function CompactRow({ count, label, children }: { count: number; label: string; children: ReactNode }) {
  const rowRef = useRef<HTMLDivElement>(null);

  // One card per press; wraps round at either end.
  function slide(direction: 1 | -1) {
    const row = rowRef.current;
    if (!row?.firstElementChild) return;
    const step = row.firstElementChild.getBoundingClientRect().width + 12;
    const end = row.scrollWidth - row.clientWidth;
    const next = direction === 1 && row.scrollLeft >= end - 4 ? 0
      : direction === -1 && row.scrollLeft <= 4 ? end
      : row.scrollLeft + direction * step;
    row.scrollTo({ left: next, behavior: 'smooth' });
  }

  return (
    <div className={`relative${count > 4 ? ' many' : ''}${count > 2 ? ' some' : ''}`}>
      <div ref={rowRef} className="ulaa-trip-row no-scrollbar">{children}</div>
      <button type="button" onClick={() => slide(-1)} aria-label={`Previous ${label}`} className="ulaa-trip-arrow prev focus-visible:ring-2 focus-visible:ring-primary"><CaretLeft size={18} aria-hidden="true" /></button>
      <button type="button" onClick={() => slide(1)} aria-label={`Next ${label}`} className="ulaa-trip-arrow next focus-visible:ring-2 focus-visible:ring-primary"><CaretRight size={18} aria-hidden="true" /></button>
    </div>
  );
}
