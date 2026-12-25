import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  MagnifyingGlass as Search,
  X,
  CaretUp as ChevronUp,
  CaretDown as ChevronDown,
  CaretLeft,
  CaretRight,
  Phone,
  Envelope as Mail,
  Download,
} from '@phosphor-icons/react';
import { getWhatsAppLink } from '../../utils/utils-index';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import type { SortDirection } from './dataTableUtils';
import { useAdminPageSize, PAGE_SIZE_OPTIONS } from '../../hooks/useAdminPageSize';
import Select from './Select';

// Shared "table card" header — title + live "Showing X–Y of N" subtitle on
// the left, search bar aligned to the right in the same row. Used by both
// AdminEnquiries and AdminWaitlist so their table cards look and behave
// identically (title row lives *inside* the card, above the table itself,
// with the search box that used to live in the filter bar now living here
// instead).
interface TableHeaderBarProps {
  title: string;
  rangeStart: number;
  rangeEnd: number;
  total: number;
  itemLabel: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  // Optional — pages that support CSV export pass a handler here and get an
  // "Export CSV" button next to the search box for free. Omitted entirely
  // (not just disabled) on pages that don't wire it up.
  onExport?: () => void;
  exportLabel?: string;
  // 'primary' = solid brand-colour button (same look as the page's "Add" button);
  // default 'outline' keeps the original look for every other table.
  exportVariant?: 'outline' | 'primary';
  // Optional — pass the table's page-size key (see useAdminPageSize) to show a "Rows" selector.
  pageSizeKey?: string;
  // Optional — extra controls (e.g. a Filters button) shown between the search box and the Rows / Export controls.
  actions?: ReactNode;
}

function PageSizeSelect({ storeKey }: { storeKey: string }) {
  const [size, setSize] = useAdminPageSize(storeKey);
  return (
    <div className="flex items-center gap-1.5 text-xs text-dark-muted shrink-0">
      <span className="hidden sm:inline" aria-hidden="true">Rows</span>
      {/* App-themed dropdown (same Select used across the admin) instead of the
          native OS <select>, whose open list can't be styled. */}
      <div className="w-[4.5rem]" aria-label="Rows per page">
        <Select<number>
          value={size}
          onChange={setSize}
          options={PAGE_SIZE_OPTIONS.map(n => ({ value: n, label: String(n) }))}
          size="sm"
        />
      </div>
    </div>
  );
}

export function TableHeaderBar({
  title,
  rangeStart,
  rangeEnd,
  total,
  itemLabel,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  onExport,
  exportLabel = 'Export CSV',
  exportVariant = 'outline',
  pageSizeKey,
  actions,
}: TableHeaderBarProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 pt-4 sm:pt-5 pb-4">
      <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5 min-w-0">
        <h2 className="font-button font-bold text-dark text-base truncate">{title}</h2>
        <p className="text-dark-muted text-xs whitespace-nowrap">
          {total === 0 ? `No ${itemLabel.toLowerCase()} found` : `Showing ${rangeStart}\u2013${rangeEnd} of ${total} ${itemLabel}`}
        </p>
      </div>
      <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
        <div className="relative flex-1 sm:w-72">
          <label htmlFor={`table-search-${title.replace(/\s+/g, '-').toLowerCase()}`} className="sr-only">{searchPlaceholder}</label>
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-muted pointer-events-none" aria-hidden="true" />
          <input
            id={`table-search-${title.replace(/\s+/g, '-').toLowerCase()}`}
            type="text"
            value={searchValue}
            onChange={ev => onSearchChange(ev.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-8 py-1.5 rounded-md border-2 border-background-warm bg-background font-body text-dark text-sm focus:border-primary outline-none transition-colors"
          />
          {searchValue && (
            <button
              onClick={() => onSearchChange('')}
              className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] absolute right-2.5 top-1/2 -translate-y-1/2 text-dark-muted hover:text-dark"
              aria-label="Clear search"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
        {actions}
        {pageSizeKey && <PageSizeSelect storeKey={pageSizeKey} />}
        {onExport && (
          <button
            onClick={onExport}
            disabled={total === 0}
            title={total === 0 ? 'Nothing to export' : `${exportLabel} - exports exactly what's currently filtered`}
            aria-label={exportLabel}
            className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border-2 text-sm font-button font-semibold disabled:opacity-40 transition-colors ${
              exportVariant === 'primary'
                ? 'bg-primary text-white border-primary shadow-warm hover:bg-primary-dark hover:border-primary-dark'
                : 'border-background-warm text-dark hover:border-primary/40 hover:text-primary disabled:hover:border-background-warm disabled:hover:text-dark'
            }`}
          >
            <Download size={14} aria-hidden="true" />
            <span className="hidden sm:inline">{exportLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}

// Mobile card-list footer: "Showing X–Y of N" summary line + Prev/Next
// pagination underneath, wrapped in the same white card. Used by both
// AdminEnquiriesMobileCards and AdminWaitlistMobileCards so their footers
// stay identical. The summary line gets real breathing room below it
// (pb-3.5, on top of TablePagination's own top padding) instead of the
// text nearly touching the border above the buttons, and the actual
// counts (the range and the total) are set apart from the surrounding
// "Showing"/"of"/itemLabel words — bolder and darker — so the numbers a
// person actually scans for are the first thing that stands out.
interface MobilePaginationFooterProps {
  rangeStart: number;
  rangeEnd: number;
  total: number;
  itemLabel: string;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function MobilePaginationFooter({
  rangeStart,
  rangeEnd,
  total,
  itemLabel,
  currentPage,
  totalPages,
  onPageChange,
}: MobilePaginationFooterProps) {
  const footerRef = useRef<HTMLDivElement>(null);
  // While the pager is near the bottom of the screen, tell the floating buttons how high to sit above it.
  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      const box = footerRef.current?.getBoundingClientRect();
      const near = !!box && box.height > 0 && box.top < window.innerHeight && box.bottom > window.innerHeight - 220;
      root.style.setProperty('--pager-lift', near ? `${Math.round(window.innerHeight - box.top + 8)}px` : '0px');
    };
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      root.style.removeProperty('--pager-lift');
    };
  }, []);
  // Start the new page at its first card, not at the bottom where the pager is.
  const changePage = (page: number) => {
    onPageChange(page);
    requestAnimationFrame(() => {
      const list = footerRef.current?.previousElementSibling as HTMLElement | null;
      if (!list) return;
      list.style.scrollMarginTop = '5rem';
      list.scrollIntoView({ block: 'start' });
    });
  };
  return (
    <div
      ref={footerRef}
      data-pagination
      className="sm:hidden bg-white rounded-lg shadow-card overflow-hidden [&_nav]:border-t-0 [&_nav]:pb-1.5"
    >
      <TablePagination currentPage={currentPage} totalPages={totalPages} onPageChange={changePage} />
      <p className="text-dark-muted text-xs text-center px-4 pb-2 first:pt-2">
        {total === 0 ? (
          `No ${itemLabel} found`
        ) : (
          <>
            Showing{' '}
            <span className="font-button font-semibold text-dark">
              {rangeStart}&ndash;{rangeEnd}
            </span>{' '}
            of <span className="font-button font-semibold text-dark">{total}</span> {itemLabel}
          </>
        )}
      </p>
    </div>
  );
}

// Builds the "1 2 3 … 20" (or, given enough room, the full "1 2 3 4 5 6 7")
// page-number window shown between Prev/Next — always keeps first, last,
// current, and current's immediate neighbours, collapsing everything else
// behind an ellipsis once the list can't fit within `maxVisible` slots.
// `maxVisible` is computed from the actual available row width (see
// TablePagination below), so on a wide desktop table this naturally shows
// every page number, while a narrow phone-width row still collapses down
// to the compact windowed form instead of forcing Prev/Next off-screen.
function getPageWindow(current: number, total: number, maxVisible: number): (number | 'ellipsis')[] {
  if (total <= maxVisible) return Array.from({ length: total }, (_, i) => i + 1);

  // Reserve slots for the first page, the last page, and (worst case) the
  // two ellipsis markers between them; whatever's left of the budget is
  // split evenly as "sibling" pages shown on either side of current.
  const reserved = 4;
  const siblingBudget = Math.max(1, maxVisible - reserved);
  const siblingCount = Math.max(1, Math.floor(siblingBudget / 2));

  const pages = new Set<number>([1, total, current]);
  for (let i = 1; i <= siblingCount; i++) {
    if (current - i >= 1) pages.add(current - i);
    if (current + i <= total) pages.add(current + i);
  }
  const sorted = Array.from(pages).sort((a, b) => a - b);
  const result: (number | 'ellipsis')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push('ellipsis');
    result.push(p);
  });
  return result;
}

interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

// Approx width (px) of one page-number pill (min-w-[34px] pill + the row's
// gap-1.5/gap-2 spacing) — used to work out how many pills the available
// row width can actually hold before falling back to the collapsed window.
const PILL_SLOT_PX = 40;

// Prev and Next live outside the scrollable region (shrink-0, never inside
// the overflow-x-auto strip) so they can never get scrolled out of view or
// clipped — that was the bug: a flat-out row of page pills + Prev + Next
// with `justify-end` + `overflow-x-auto` pinned Next fully in view and left
// Prev hanging off the edge on narrow screens. Now only the page-number
// pills scroll (and only if the window genuinely can't fit), the active
// page auto-scrolls into view, and the number of pills shown adapts to
// whatever room the row actually has (via ResizeObserver below) instead of
// always collapsing past 5 pages — a wide desktop table shows every page
// number, a narrow one still collapses down to keep Prev/Next on-screen.
export function TablePagination({ currentPage, totalPages, onPageChange }: TablePaginationProps) {
  const activePageRef = useRef<HTMLButtonElement>(null);
  const pagesContainerRef = useRef<HTMLDivElement>(null);
  const [maxVisible, setMaxVisible] = useState(5);

  useEffect(() => {
    const el = pagesContainerRef.current;
    if (!el) return;
    const updateMaxVisible = () => setMaxVisible(Math.max(5, Math.floor(el.clientWidth / PILL_SLOT_PX)));
    updateMaxVisible();
    const observer = new ResizeObserver(updateMaxVisible);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    activePageRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [currentPage]);

  if (totalPages <= 1) return null;
  const pages = getPageWindow(currentPage, totalPages, maxVisible);
  return (
    <nav
      aria-label="Table pagination"
      className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-3.5 border-t border-background-warm"
    >
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        aria-label="Previous page"
        className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[36px] shrink-0 inline-flex items-center gap-1 text-xs font-button font-semibold pl-2 pr-2.5 sm:px-3 h-9 rounded-md border-2 border-background-warm text-dark hover:border-primary/30 disabled:text-dark-muted/75 disabled:hover:border-background-warm disabled:cursor-default transition-colors"
      >
        <CaretLeft size={12} weight="bold" aria-hidden="true" />
        <span className="hidden sm:inline">Prev</span>
      </button>

      <div ref={pagesContainerRef} className="flex-1 min-w-0 flex items-center justify-center gap-1.5 overflow-x-auto scrollbar-hide">
        {pages.map((p, i) =>
          p === 'ellipsis' ? (
            <span key={`ellipsis-${i}`} className="shrink-0 px-0.5 text-dark-muted text-xs select-none">
              &hellip;
            </span>
          ) : (
            <button
              key={p}
              ref={p === currentPage ? activePageRef : undefined}
              onClick={() => onPageChange(p)}
              aria-current={p === currentPage ? 'page' : undefined}
              aria-label={`Page ${p}`}
              className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[36px] shrink-0 min-w-[34px] h-9 px-2 inline-flex items-center justify-center text-xs font-button font-semibold rounded-md border-2 transition-colors ${
                p === currentPage
                  ? 'bg-primary border-primary text-white'
                  : 'border-background-warm text-dark hover:border-primary/30'
              }`}
            >
              {p}
            </button>
          )
        )}
      </div>

      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        aria-label="Next page"
        className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[36px] shrink-0 inline-flex items-center gap-1 text-xs font-button font-semibold pr-2 pl-2.5 sm:px-3 h-9 rounded-md border-2 border-background-warm text-dark hover:border-primary/30 disabled:text-dark-muted/75 disabled:hover:border-background-warm disabled:cursor-default transition-colors"
      >
        <span className="hidden sm:inline">Next</span>
        <CaretRight size={12} weight="bold" aria-hidden="true" />
      </button>
    </nav>
  );
}

// paginate() and SortDirection moved to dataTableUtils.ts alongside useDragScroll.

// Clickable column header with an up/down indicator — the up arrow lights
// up when that column is the active ascending sort, the down arrow when
// it's the active descending sort, so the current state is visible at a
// glance rather than just on hover.
interface SortableThProps<K extends string> {
  label: string;
  sortKey: K;
  activeKey: K | null;
  direction: SortDirection;
  onSort: (key: K) => void;
  className?: string;
}

export function SortableTh<K extends string>({ label, sortKey, activeKey, direction, onSort, className = '' }: SortableThProps<K>) {
  const isActive = activeKey === sortKey;
  const ariaSort: 'ascending' | 'descending' | 'none' = isActive
    ? (direction === 'asc' ? 'ascending' : 'descending')
    : 'none';
  const nextDirectionLabel = isActive && direction === 'asc' ? 'descending' : 'ascending';
  return (
    <th className={className} aria-sort={ariaSort}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        aria-label={`Sort by ${label}, ${nextDirectionLabel}`}
        className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] inline-flex items-center gap-1 hover:text-primary transition-colors"
      >
        <span>{label}</span>
        <span className="flex flex-col justify-center leading-none" aria-hidden="true">
          <ChevronUp size={10} className={`-mb-0.5 ${isActive && direction === 'asc' ? 'text-primary' : 'text-dark-muted/30'}`} />
          <ChevronDown size={10} className={isActive && direction === 'desc' ? 'text-primary' : 'text-dark-muted/30'} />
        </span>
      </button>
    </th>
  );
}

// Reach-out shortcuts shown next to a lead/waitlist row's phone and email —
// tel:, mailto:, and a WhatsApp deep-link prefilled with a short templated
// message. Shared by AdminEnquiries and AdminWaitlist so both tables get
// identical behavior instead of each hand-rolling its own contact markup.
// Stops propagation on click so this can sit inside a clickable row without
// also triggering the row's own click handler (e.g. "open details").
interface ContactQuickLinksProps {
  phone?: string | null;
  email?: string | null;
  // First-name only is plenty for a WhatsApp opener and keeps the
  // prefilled text from reading like a form letter.
  name?: string | null;
  tripTitle?: string | null;
  size?: 'sm' | 'md';
}

export function ContactQuickLinks({ phone, email, name, tripTitle, size = 'sm' }: ContactQuickLinksProps) {
  const hasPhone = !!phone && phone.trim().length > 0;
  const hasEmail = !!email && email.trim().length > 0;
  if (!hasPhone && !hasEmail) return null;

  const dim = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';
  const iconSize = size === 'sm' ? 12 : 13;
  const firstName = name?.trim().split(/\s+/)[0];
  const greeting = firstName ? `Hi ${firstName}` : 'Hi';
  const whatsappMessage = tripTitle
    ? `${greeting}, following up on your ${tripTitle} enquiry with Ulaa - `
    : `${greeting}, following up on your enquiry with Ulaa - `;

  const btnClass = `shrink-0 inline-flex items-center justify-center ${dim} rounded-full border border-background-warm text-dark-muted hover:border-primary/40 hover:text-primary transition-colors`;

  // Labels include the person's name (falling back to a generic form when
  // no name was passed in) so that repeated rows of these icon-only links
  // — one set per person in a table — are distinguishable from one another
  // to a screen reader user, not just "Call" / "Email" with no indication
  // of which row it belongs to.
  const whatsappLabel = name ? `Message ${name} on WhatsApp` : 'Message on WhatsApp';
  const callLabel = name ? `Call ${name}` : 'Call';
  const emailLabel = name ? `Email ${name}` : 'Email';

  return (
    <span className="inline-flex items-center gap-1" onClick={e => e.stopPropagation()}>
      {hasPhone && (
        <a
          href={getWhatsAppLink(phone!, whatsappMessage)}
          target="_blank"
          rel="noopener noreferrer"
          title={whatsappLabel}
          aria-label={whatsappLabel}
          className={`${btnClass} !bg-primary/10 !border-primary/10 !text-primary`}
        >
          <WhatsAppIcon size={iconSize} />
        </a>
      )}
      {hasPhone && (
        <a href={`tel:${phone}`} title={callLabel} aria-label={callLabel} className={btnClass}>
          <Phone size={iconSize} aria-hidden="true" />
        </a>
      )}
      {hasEmail && (
        <a href={`mailto:${email}`} title={emailLabel} aria-label={emailLabel} className={btnClass}>
          <Mail size={iconSize} aria-hidden="true" />
        </a>
      )}
    </span>
  );
}
