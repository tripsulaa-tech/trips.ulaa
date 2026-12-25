import { useState } from 'react';
import type { Icon } from '@phosphor-icons/react';
import SlidePager from './SlidePager';

interface KpiCardData {
  label: string;
  value: number | string;
  sub?: string;
  icon: Icon;
  /** Small line under the label (e.g. "3 travellers"). */
  hint?: string;
  /** Makes the card a button (e.g. jump to the matching tab). */
  onClick?: () => void;
  /** Outlines the card when it needs attention. */
  hot?: boolean;
  /** Highlights the card as the active filter/tab (used when the cards double as tabs). */
  selected?: boolean;
}

// One card body shared by the desktop grid and the mobile carousel, so both stay identical.
function KpiBody({ card, iconSize }: { card: KpiCardData; iconSize: number }) {
  const Icon = card.icon;
  return (
    <>
      <div className="flex items-center gap-2">
        <Icon size={iconSize} className="shrink-0 text-primary" aria-hidden="true" />
        <p className="font-display text-2xl font-bold text-dark leading-tight tabular-nums truncate">{card.value}</p>
      </div>
      <p className="text-dark-muted text-xs font-medium truncate mt-1">{card.label}</p>
      {card.hint && <p className="text-dark-muted/80 text-meta truncate">{card.hint}</p>}
    </>
  );
}

function kpiShell(card: KpiCardData, base: string, key: string) {
  if (card.selected) base = base.replace('bg-white', 'bg-primary-50');
  const ring = card.selected
    ? ' border-2 border-primary'
    : card.hot
      ? ' border-2 border-warning-border'
      : card.onClick
        ? ' border-2 border-transparent'
        : '';
  if (card.onClick)
    return (
      <button key={key} type="button" onClick={card.onClick} aria-pressed={card.selected} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] ${base + ring + ' flex flex-col items-start justify-start text-left transition-colors hover:border-primary/40'}`}>
        <KpiBody card={card} iconSize={base.includes('w-[132px]') ? 18 : 20} />
      </button>
    );
  return (
    <div key={key} className={base + ring}>
      <KpiBody card={card} iconSize={base.includes('w-[132px]') ? 18 : 20} />
    </div>
  );
}

// Explicit lookup rather than a template literal (`lg:grid-cols-${n}`) so
// Tailwind's JIT compiler sees each class name as a literal it can find in
// the source and doesn't purge it from the build.
const LG_COLS: Record<number, string> = {
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
  6: 'lg:grid-cols-6',
};

// Desktop grid of KPI summary cards, e.g. the "Total / Open / Booked /
// Cancelled" row at the top of Enquiries and Waitlist. Icon style matches
// the Dashboard's KPI cards: no background circle, every icon in the same
// brand color. `columns` should match however many cards the caller passes
// (defaults to 5, Enquiries' count) — otherwise a caller with a different
// count than the grid's column count gets a lone card orphaned on its own
// row at the lg breakpoint, as Waitlist's 6th card did against a
// hardcoded 5-column grid.
export function KpiCards({ cards, columns = 5 }: { cards: readonly KpiCardData[]; columns?: 3 | 4 | 5 | 6 }) {
  return (
    <div className={`hidden sm:grid sm:grid-cols-3 ${LG_COLS[columns]} gap-3 sm:gap-4`}>
      {cards.map(card => kpiShell(card, 'bg-white rounded-lg p-4 shadow-card min-w-0', card.label))}
    </div>
  );
}

// Mobile-only: same KPI data as KpiCards, but laid out as a horizontally-
// scrolling carousel of compact cards, rather than a cramped 2-col grid.
//
// `grid` swaps the scrolling strip for a 2-column grid of compact cards (better for 3 to 6 cards you
// want to see at once, and for cards that double as filters): every card is visible and easy to tap.
export function KpiCarousel({ cards, grid = false }: { cards: readonly KpiCardData[]; grid?: boolean }) {
  const [slide, setSlide] = useState(0);
  if (grid) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:hidden">
        {cards.map(card => kpiShell(card, 'bg-white rounded-lg px-3 py-2.5 shadow-card min-w-0', card.label))}
      </div>
    );
  }
  return (
    <div className="sm:hidden">
      <div
        onScroll={e => {
          const el = e.currentTarget;
          const step = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
          if (!step) return;
          const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
          setSlide(atEnd ? cards.length - 1 : Math.round(el.scrollLeft / (step + 10)));
        }}
        className="flex gap-2.5 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-hide"
      >
        {cards.map(card => kpiShell(card, 'shrink-0 w-[132px] snap-start bg-white rounded-lg p-3 shadow-card', card.label))}
      </div>
      <SlidePager count={cards.length} index={Math.min(slide, cards.length - 1)} />
    </div>
  );
}
