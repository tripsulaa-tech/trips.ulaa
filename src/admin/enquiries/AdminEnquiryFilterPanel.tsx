import { useState, useEffect, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowsClockwise as RefreshCw,
  CaretDown as ChevronDown,
  ChatCircle as MessageCircle,
  CalendarDot as CalendarClock,
  SlidersHorizontal,
  X,
} from '@phosphor-icons/react';
import FilterDropdown from './AdminFilterDropdown';

// Filter panel for the admin Enquiries page, with two layouts:
//
//  - Desktop / tablet (sm and up): the original single row of labelled
//    dropdowns (Trip, Lead Status, Booking Journey, Payment, Booking, Group,
//    Food, Package, Source) plus the General Enquiries / Follow-ups Due
//    toggles and Clear All.
//  - Phone (below sm): Trip + a "Filters" button, a scrolling row of quick
//    chips (Booked, Not booked, Unpaid, Partial, Follow-ups due), removable
//    chips for whatever is applied, and a bottom sheet holding every filter
//    with a sticky footer: Clear + "Show N results". Changes apply live so the
//    count on that button is always accurate.

type Option<T extends string> = { key: T; label: string; count: number; icon?: ReactNode; hint?: string };

type ActiveChip = { id: string; label: string; clear: () => void };

type FilterSet<T extends string> = {
  value: T;
  onChange: (v: T) => void;
  options: Option<T>[];
};

export interface AdminEnquiryFilterPanelProps {
  trip: {
    selectedKey: string | null;
    selectedLabel: string | null;
    onSelect: (key: string | null) => void;
    options: { key: string; label: string; count: number; section?: string }[];
    generalKey: string;
    generalCount: number;
  };
  booking: FilterSet<string>;
  payment: FilterSet<string>;
  followUp: { active: boolean; count: number; onToggle: () => void };
  leadStatus: FilterSet<string>;
  journey: FilterSet<string>;
  group: FilterSet<string>;
  food: FilterSet<string>;
  pkg: FilterSet<string>;
  source: FilterSet<string>;
  /** Salespeople only: one-tap "My work" views. When present the panel switches to the simpler,
   *  role-friendly layout (Trip, Stage, Payment, Source) and hides the ops-only filters. */
  salesView?: FilterSet<string>;
  /** Sales layout: hide the ops-only filters entirely (admins get them under "More filters"). */
  simple?: boolean;
  /** Heading of the one-tap view row ("My work" for sales, "Needs attention" for admins). */
  viewLabel?: string;
  /** Admin only: filter by the salesperson handling the lead. */
  handler?: FilterSet<string>;
  /** Admin only: referral-credit status. */
  credit?: FilterSet<string>;
  searchQuery: string;
  onClearSearch: () => void;
  activeCount: number;
  onClearAll: () => void;
  shownCount: number;
  totalCount: number;
}

export function Chip({
  selected, onClick, count, children, dim = false, className = '', tall = false, title,
}: {
  title?: string;
  selected: boolean;
  onClick: () => void;
  count?: number;
  children: ReactNode;
  dim?: boolean;
  className?: string;
  /** 40px tall on desktop, to line up with the Trip select and More filters button. */
  tall?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      title={title}
      className={`inline-flex shrink-0 items-center gap-1.5 h-9 ${tall ? 'sm:h-10' : 'sm:h-8'} px-3 rounded-md border-2 text-xs font-button font-semibold whitespace-nowrap transition-colors ${
        selected
          ? 'bg-primary text-white border-primary'
          : `bg-white border-background-warm hover:border-primary/40 ${className || 'text-dark'} ${dim ? 'opacity-50' : ''}`
      } sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
    >
      {children}
      {count !== undefined && (
        <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-2xs ${
          selected ? 'bg-white/25' : 'bg-background-warm text-dark-muted'
        }`}>
          {count}
        </span>
      )}
    </button>
  );
}

function Group({ label, set }: { label: string; set: FilterSet<string> }) {
  // Options with no results are left out so each filter fits on one line. The
  // applied one always stays, so it can still be seen and switched off.
  const options = set.options.filter(o => o.key === 'all' || o.count > 0 || o.key === set.value);
  if (set.value === 'all' && !options.some(o => o.key !== 'all')) return null;

  return (
    <div className="min-w-0">
      <p className="text-2xs font-button font-bold text-dark-muted uppercase tracking-wide mb-1">{label}</p>
      {/* One line per filter: a long list scrolls sideways instead of wrapping. */}
      <div role="group" aria-label={label} className="flex gap-1.5 overflow-x-auto -mx-4 px-4 -my-1 py-1 [scrollbar-width:none]">
        {options.map(opt => {
          const selected = set.value === opt.key;
          return (
            <Chip
              key={opt.key}
              selected={selected}
              count={opt.count}
              className={opt.key === 'veg' ? 'text-success-fg' : opt.key === 'non_veg' ? 'text-danger-fg' : undefined}
              // Tapping the active chip again resets that filter to "All".
              onClick={() => set.onChange(selected && opt.key !== 'all' ? 'all' : opt.key)}
            >
              {opt.icon}
              {opt.label}
            </Chip>
          );
        })}
      </div>
    </div>
  );
}

/** Desktop filter box in the original style: label on top, a button showing the
 *  current value, and a dropdown list of options with counts underneath. */
export function DeskField({
  id, label, value, display, options, onSelect, open, onToggle, className = '', align = 'left',
}: {
  id: string;
  label: string;
  value: string;
  display: string;
  options: { key: string; label: string; count: number; section?: string }[];
  onSelect: (key: string) => void;
  open: boolean;
  onToggle: () => void;
  className?: string;
  align?: 'left' | 'right';
}) {
  return (
    <div className={`relative min-w-0 ${className}`}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={onToggle}
        className={`max-w-full flex items-center gap-1.5 h-[38px] rounded-md border-2 px-2.5 transition-colors ${
          open ? 'border-primary/50 bg-white' : value !== 'all' ? 'border-primary/40 bg-primary/5' : 'border-background-warm bg-white hover:border-primary/30'
        } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
      >
        <span className="text-xs text-dark-muted whitespace-nowrap">{label}</span>
        <span className="text-sm font-button font-medium text-primary truncate">{display}</span>
        <ChevronDown size={12} className={`text-dark-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && <FilterDropdown align={align} value={value} onSelect={onSelect} options={options} onClose={onToggle} title={label} />}
    </div>
  );
}

function labelOf(set: FilterSet<string>): string {
  return set.options.find(o => o.key === set.value)?.label ?? set.value;
}

export default function AdminEnquiryFilterPanel(p: AdminEnquiryFilterPanelProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tripOpen, setTripOpen] = useState(false);

  const secondaryActiveCount =
    (p.leadStatus.value !== 'all' ? 1 : 0) + (p.journey.value !== 'all' ? 1 : 0) +
    (p.group.value !== 'all' ? 1 : 0) + (p.food.value !== 'all' ? 1 : 0) +
    (p.pkg.value !== 'all' ? 1 : 0) + (p.source.value !== 'all' ? 1 : 0) +
    (p.handler && p.handler.value !== 'all' ? 1 : 0) + (p.credit && p.credit.value !== 'all' ? 1 : 0);
  // Admin desktop: the less-used filters live behind "More filters".
  const hasMore = !!p.salesView && !p.simple;
  const moreActiveCount =
    (p.leadStatus.value !== 'all' ? 1 : 0) + (p.booking.value !== 'all' ? 1 : 0) + (p.group.value !== 'all' ? 1 : 0) +
    (p.food.value !== 'all' ? 1 : 0) + (p.pkg.value !== 'all' ? 1 : 0);
  const [moreOpen, setMoreOpen] = useState(moreActiveCount > 0);
  // Filters that live inside the phone sheet (everything except Trip and search,
  // which stay on the page).
  const sheetActiveCount =
    secondaryActiveCount + (p.booking.value !== 'all' ? 1 : 0) + (p.payment.value !== 'all' ? 1 : 0) + (p.followUp.active ? 1 : 0);
  // Desktop: which single filter dropdown is open (only one at a time).
  const [openDesk, setOpenDesk] = useState<string | null>(null);

  // Phone sheet: lock page scroll behind it and close on Escape.
  useEffect(() => {
    if (!sheetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setSheetOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [sheetOpen]);

  const clearSheetFilters = () => {
    p.booking.onChange('all');
    p.payment.onChange('all');
    if (p.followUp.active) p.followUp.onToggle();
    p.leadStatus.onChange('all');
    p.journey.onChange('all');
    p.group.onChange('all');
    p.food.onChange('all');
    p.pkg.onChange('all');
    p.source.onChange('all');
    p.handler?.onChange('all');
    p.credit?.onChange('all');
  };

  const countOf = (set: FilterSet<string>, key: string) => set.options.find(o => o.key === key)?.count ?? 0;

  const trimmedSearch = p.searchQuery.trim();
  const candidates: (ActiveChip | false | undefined)[] = [
    p.trip.selectedKey !== null && {
      id: 'trip', label: p.trip.selectedLabel ?? 'Trip', clear: () => p.trip.onSelect(null),
    },
    p.booking.value !== 'all' && { id: 'booking', label: labelOf(p.booking), clear: () => p.booking.onChange('all') },
    p.payment.value !== 'all' && { id: 'payment', label: labelOf(p.payment), clear: () => p.payment.onChange('all') },
    p.salesView && p.salesView.value !== 'all' && { id: 'view', label: labelOf(p.salesView), clear: () => p.salesView!.onChange('all') },
    p.handler && p.handler.value !== 'all' && { id: 'handler', label: `Handler: ${labelOf(p.handler)}`, clear: () => p.handler!.onChange('all') },
    p.credit && p.credit.value !== 'all' && { id: 'credit', label: labelOf(p.credit), clear: () => p.credit!.onChange('all') },
    p.followUp.active && { id: 'followup', label: 'Follow-ups due', clear: p.followUp.onToggle },
    p.leadStatus.value !== 'all' && { id: 'lead', label: `Lead: ${labelOf(p.leadStatus)}`, clear: () => p.leadStatus.onChange('all') },
    p.journey.value !== 'all' && { id: 'journey', label: labelOf(p.journey), clear: () => p.journey.onChange('all') },
    p.group.value !== 'all' && { id: 'group', label: labelOf(p.group), clear: () => p.group.onChange('all') },
    p.food.value !== 'all' && { id: 'food', label: labelOf(p.food), clear: () => p.food.onChange('all') },
    p.pkg.value !== 'all' && { id: 'pkg', label: labelOf(p.pkg), clear: () => p.pkg.onChange('all') },
    p.source.value !== 'all' && { id: 'source', label: `Source: ${labelOf(p.source)}`, clear: () => p.source.onChange('all') },
    trimmedSearch !== '' && { id: 'search', label: `Search: “${trimmedSearch}”`, clear: p.onClearSearch },
  ];
  const activeChips = candidates.filter((c): c is ActiveChip => !!c);

  const tripDropdown = (id: string, open: boolean, setOpen: (v: boolean | ((o: boolean) => boolean)) => void, widthClass: string) => (
    <div className={`relative w-full ${widthClass}`}>
      <label htmlFor={id} className="block text-2xs font-button font-bold text-dark-muted uppercase tracking-wide mb-1.5">Trip</label>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center justify-between gap-2 rounded-md border-2 px-3 h-10 bg-white transition-colors ${
          open ? 'border-primary/50' : 'border-background-warm hover:border-primary/30'
        } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
      >
        <span className="text-sm font-button font-medium text-primary truncate">{p.trip.selectedLabel ?? 'All trips'}</span>
        <ChevronDown size={14} className={`text-dark-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <FilterDropdown
          value={p.trip.selectedKey ?? 'all'}
          onSelect={key => { p.trip.onSelect(key === 'all' ? null : key); setOpen(false); }}
          options={p.trip.options}
          onClose={() => setOpen(false)}
          title="Trip"
        />
      )}
    </div>
  );

  const generalChip = p.trip.generalCount > 0 && (
    <Chip
      selected={p.trip.selectedKey === p.trip.generalKey}
      count={p.trip.generalCount}
      onClick={() => p.trip.onSelect(p.trip.selectedKey === p.trip.generalKey ? null : p.trip.generalKey)}
      className="text-dark"
      tall
    >
      <MessageCircle size={13} className="shrink-0" aria-hidden="true" />
      General Enquiries
    </Chip>
  );

  const followUpChip = (p.followUp.count > 0 || p.followUp.active) && (
    <Chip selected={p.followUp.active} count={p.followUp.count} onClick={p.followUp.onToggle} className="text-dark" tall>
      <CalendarClock size={13} className="shrink-0" aria-hidden="true" />
      Due today / overdue
    </Chip>
  );

  // One quick chip that toggles a single value of a filter on/off.
  const quick = (set: FilterSet<string>, key: string, label: string) => {
    const selected = set.value === key;
    return (
      <Chip key={`${label}`} selected={selected} count={countOf(set, key)} dim={countOf(set, key) === 0} onClick={() => set.onChange(selected ? 'all' : key)}>
        {label}
      </Chip>
    );
  };

  return (
    <div className="bg-white rounded-lg shadow-card p-4 sm:p-2.5">
      {/* ───────────────────────── Phone ───────────────────────── */}
      <div className="sm:hidden space-y-3">
        {(tripOpen) && <div className="fixed inset-0 z-20" onClick={() => setTripOpen(false)} />}
        <div className="flex items-end gap-2">
          {tripDropdown('enq-filter-trip-m', tripOpen, setTripOpen, 'flex-1 min-w-0')}
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-haspopup="dialog"
            className={`shrink-0 inline-flex items-center gap-1.5 h-10 px-3.5 rounded-md border-2 text-sm font-button font-bold transition-colors ${
              sheetActiveCount > 0 ? 'border-primary text-primary bg-primary/5' : 'border-background-warm text-dark'
            } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Filters
            {sheetActiveCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-md bg-primary text-white text-2xs">
                {sheetActiveCount}
              </span>
            )}
          </button>
        </div>

        {/* Quick chips — the filters used most, one tap, scroll sideways */}
        <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Quick filters">
          {p.salesView ? (
            <>
              {p.salesView.options.filter(o => o.key !== 'all').map(o => quick(p.salesView!, o.key, o.label))}
              {followUpChip}
              {generalChip}
            </>
          ) : (
            <>
              {generalChip}
              {quick(p.booking, 'booked', 'Booked')}
              {quick(p.booking, 'not_booked', 'Not booked')}
              {quick(p.payment, 'unpaid', 'Unpaid')}
              {quick(p.payment, 'partial', 'Partial')}
              {followUpChip}
            </>
          )}
        </div>

        {/* One tidy footer: result count, extra filter tags and Clear all.
            The trip has no tag here because the Trip box above already shows it. */}
        {p.activeCount > 0 && (
          <div className="space-y-2 border-t border-background-warm pt-2">
            {activeChips.some(c => c.id !== 'trip') && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeChips.filter(c => c.id !== 'trip').map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={c.clear}
                    aria-label={`Remove filter ${c.label}`}
                    className="inline-flex items-center gap-1 h-7 max-w-full pl-2.5 pr-2 rounded-md border border-primary/30 bg-white text-primary text-xs font-button font-semibold outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="truncate">{c.label}</span>
                    <X size={12} weight="bold" className="shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-dark-muted" aria-live="polite">
                Showing <span className="font-semibold text-dark">{p.shownCount}</span> of {p.totalCount} enquiries
              </p>
              <button
                type="button"
                onClick={p.onClearAll}
                className="inline-flex shrink-0 items-center gap-1 h-7 px-1 text-xs font-button font-semibold text-primary rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <RefreshCw size={12} aria-hidden="true" /> Clear all
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom sheet — every filter, phone only */}
      <AnimatePresence>
        {sheetOpen && (
          <div className="sm:hidden fixed inset-0 z-(--z-dialog) flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Filters">
            <motion.div
              className="absolute inset-0 bg-black/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSheetOpen(false)}
            />
            <motion.div
              className="relative bg-white rounded-t-2xl shadow-warm-lg flex flex-col max-h-[88%]"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'tween', duration: 0.22 }}
            >
              <div className="flex items-center gap-2 px-4 pt-4 pb-3 border-b border-background-warm">
                <SlidersHorizontal size={16} className="text-dark shrink-0" aria-hidden="true" />
                <h2 className="font-button font-bold text-dark text-base flex-1">Filters</h2>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close filters"
                  className="inline-flex items-center justify-center p-1.5 -mr-1.5 rounded-full text-dark-muted hover:bg-background-warm min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3">
                {p.handler && <Group label="Handler" set={p.handler} />}
                {p.credit && <Group label="Referral credit" set={p.credit} />}
                {!p.simple && <Group label="Booking" set={p.booking} />}
                <Group label="Payment" set={p.payment} />
                {!p.salesView && followUpChip && (
                  <div>
                    <p className="text-2xs font-button font-bold text-dark-muted uppercase tracking-wide mb-1">Follow-up</p>
                    {followUpChip}
                  </div>
                )}
                {!p.simple && <Group label="Lead Status" set={p.leadStatus} />}
                {!p.simple && <Group label="Group / Solo" set={p.group} />}
                {!p.simple && <Group label="Food" set={p.food} />}
                {!p.simple && <Group label="Price Tier" set={p.pkg} />}
                <Group label={p.simple ? 'Stage' : 'Booking Journey'} set={p.journey} />
                <Group label="Source" set={p.source} />
              </div>

              <div className="flex items-center gap-2 px-4 pt-3 border-t border-background-warm pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={clearSheetFilters}
                  disabled={sheetActiveCount === 0}
                  className={`shrink-0 h-11 px-4 rounded-md border-2 text-sm font-button font-semibold transition-colors ${
                    sheetActiveCount === 0 ? 'border-background-warm text-dark-muted/40' : 'border-background-warm text-dark hover:border-primary/30'
                  } outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  className="flex-1 h-11 rounded-md bg-primary text-white text-sm font-button font-bold hover:opacity-90 transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                  aria-live="polite"
                >
                  {p.shownCount === 0 ? 'No results' : `Show ${p.shownCount} result${p.shownCount === 1 ? '' : 's'}`}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ───────────────────── Desktop / tablet (original layout) ───────────────────── */}
      <div className="hidden sm:block">
        {openDesk && <div className="fixed inset-0 z-20" onClick={() => setOpenDesk(null)} />}

        {/* Salespeople: their day-to-day lists first, one tap each. */}
        {p.salesView && (
          <div className="flex flex-wrap items-center gap-2 pb-2.5 mb-2.5 border-b border-background-warm" role="group" aria-label={p.viewLabel ?? 'My work'}>
            <span className="text-2xs font-button font-bold text-dark-muted uppercase tracking-wide mr-1">{p.viewLabel ?? 'My work'}</span>
            {p.salesView.options.map(o => {
              const selected = p.salesView!.value === o.key;
              return (
                <Chip
                  key={o.key}
                  selected={selected}
                  count={o.count}
                  title={o.hint}
                  dim={o.count === 0 && o.key !== 'all'}
                  onClick={() => p.salesView!.onChange(selected && o.key !== 'all' ? 'all' : o.key)}
                >
                  {o.label}
                </Chip>
              );
            })}
            {followUpChip}
          </div>
        )}

        <div className="flex items-start gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            <DeskField
              id="enq-filter-trip" label="Trip" className="max-w-[20rem]"
              value={p.trip.selectedKey ?? 'all'}
              display={p.trip.selectedLabel ?? 'All'}
              options={p.trip.options}
              onSelect={key => { p.trip.onSelect(key === 'all' ? null : key); setOpenDesk(null); }}
              open={openDesk === 'trip'}
              onToggle={() => setOpenDesk(o => (o === 'trip' ? null : 'trip'))}
            />

            {p.trip.generalCount > 0 && (
              <button
                type="button"
                onClick={() => p.trip.onSelect(p.trip.selectedKey === p.trip.generalKey ? null : p.trip.generalKey)}
                title="Enquiries not linked to any trip - Contact Us messages and manual entries logged without picking a trip"
                className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-button font-semibold rounded-md border-2 px-3 h-[38px] transition-colors whitespace-nowrap ${
                  p.trip.selectedKey === p.trip.generalKey
                    ? 'bg-primary text-white border-primary'
                    : 'border-background-warm text-dark hover:border-primary/30'
                } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
              >
                <MessageCircle size={13} className="shrink-0" aria-hidden="true" />
                General Enquiries
                <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md text-2xs ${
                  p.trip.selectedKey === p.trip.generalKey ? 'bg-white/20' : 'bg-background-warm'
                }`}>
                  {p.trip.generalCount}
                </span>
              </button>
            )}

            {p.handler && (
              <DeskField
                id="enq-filter-handler" label="Handler"
                value={p.handler.value} display={labelOf(p.handler)} options={p.handler.options}
                onSelect={k => { p.handler!.onChange(k); setOpenDesk(null); }}
                open={openDesk === 'handler'}
                onToggle={() => setOpenDesk(o => (o === 'handler' ? null : 'handler'))}
              />
            )}

            {([
              ['query', 'Lead Status', p.leadStatus],
              ['journey', p.simple ? 'Stage' : 'Booking Journey', p.journey],
              ['pay', 'Payment', p.payment],
              ['booked', 'Booking', p.booking],
            ] as const).filter(([key]) => !p.salesView || key === 'journey' || key === 'pay').map(([key, label, set]) => (
              <DeskField
                key={key} id={`enq-filter-${key}`} label={label}
                value={set.value} display={labelOf(set)} options={set.options}
                onSelect={k => { set.onChange(k); setOpenDesk(null); }}
                open={openDesk === key}
                onToggle={() => setOpenDesk(o => (o === key ? null : key))}
              />
            ))}

            {!p.salesView && (p.followUp.count > 0 || p.followUp.active) && (
              <button
                type="button"
                onClick={p.followUp.onToggle}
                title="Contacted leads with a follow-up reminder due today or overdue"
                className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-button font-semibold rounded-md border-2 px-3 h-[38px] transition-colors whitespace-nowrap ${
                  p.followUp.active
                    ? 'bg-primary text-white border-primary'
                    : 'border-background-warm text-dark hover:border-primary/30'
                } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
              >
                <CalendarClock size={13} className="shrink-0" aria-hidden="true" />
                Follow-ups Due
                <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md text-2xs ${
                  p.followUp.active ? 'bg-white/20' : 'bg-background-warm'
                }`}>
                  {p.followUp.count}
                </span>
              </button>
            )}

            {!p.salesView && ([
              ['group', 'Group / Solo', p.group],
              ['food', 'Food', p.food],
              ['package', 'Price Tier', p.pkg],
            ] as const).map(([key, label, set]) => (
              <DeskField
                key={key} id={`enq-filter-${key}`} label={label}
                value={set.value} display={labelOf(set)} options={set.options}
                onSelect={k => { set.onChange(k); setOpenDesk(null); }}
                open={openDesk === key}
                onToggle={() => setOpenDesk(o => (o === key ? null : key))}
              />
            ))}

            {p.credit && (
              <DeskField
                id="enq-filter-credit" label="Credit"
                value={p.credit.value} display={labelOf(p.credit)} options={p.credit.options}
                onSelect={k => { p.credit!.onChange(k); setOpenDesk(null); }}
                open={openDesk === 'credit'}
                onToggle={() => setOpenDesk(o => (o === 'credit' ? null : 'credit'))}
              />
            )}

            <DeskField
              id="enq-filter-more" label="Source" align="right"
              value={p.source.value} display={labelOf(p.source)}
              options={p.source.options.map(o => (o.key === 'all' ? { ...o, label: 'All sources' } : o))}
              onSelect={k => { p.source.onChange(k); setOpenDesk(null); }}
              open={openDesk === 'more'}
              onToggle={() => setOpenDesk(o => (o === 'more' ? null : 'more'))}
            />

            {hasMore && (
              <button
                type="button"
                onClick={() => setMoreOpen(v => !v)}
                aria-expanded={moreOpen}
                className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-button font-semibold rounded-md border-2 px-3 h-[38px] transition-colors whitespace-nowrap ${
                  moreActiveCount > 0 ? 'border-primary/40 bg-primary/5 text-primary' : 'border-background-warm text-dark hover:border-primary/30'
                } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
              >
                <SlidersHorizontal size={13} className="shrink-0" aria-hidden="true" />
                More filters
                {moreActiveCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md text-2xs bg-primary text-white">{moreActiveCount}</span>
                )}
                <ChevronDown size={12} className={`transition-transform ${moreOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={p.onClearAll}
            disabled={p.activeCount === 0}
            className={`shrink-0 inline-flex items-center justify-center gap-1.5 text-xs font-button font-semibold rounded-md border-2 px-3 h-[38px] transition-colors whitespace-nowrap ${
              p.activeCount === 0
                ? 'border-background-warm text-dark-muted/75 cursor-default'
                : 'border-background-warm text-dark hover:border-primary/30'
            } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
          >
            <RefreshCw size={13} aria-hidden="true" /> Clear{p.activeCount > 0 ? ` (${p.activeCount})` : ''}
          </button>
        </div>

        {/* Admin: the filters used less often, tucked away until asked for. */}
        {hasMore && moreOpen && (
          <div className="flex flex-wrap items-center gap-2 mt-2.5 pt-2.5 border-t border-background-warm">
            {([
              ['query', 'Lead Status', p.leadStatus],
              ['booked', 'Booking', p.booking],
              ['group', 'Group / Solo', p.group],
              ['food', 'Food', p.food],
              ['package', 'Price Tier', p.pkg],
            ] as const).map(([key, label, set]) => (
              <DeskField
                key={key} id={`enq-filter-${key}`} label={label}
                value={set.value} display={labelOf(set)} options={set.options}
                onSelect={k => { set.onChange(k); setOpenDesk(null); }}
                open={openDesk === key}
                onToggle={() => setOpenDesk(o => (o === key ? null : key))}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
