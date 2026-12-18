// Previous / next arrows + a dropdown + a filter icon on the Enquiry Details page, so an
// admin can walk through everyone on the same trip without going back to the Enquiries
// list. The people are the other enquiries on this enquiry's trip, A to Z by name (group
// seats stay in seat order). The filter icon narrows that list to travellers who are
// Booked (have a Booking ID) or Not booked yet. The person being viewed always stays in
// the list, so the dropdown never goes blank. Hidden when the enquiry has no trip or is
// the only one on it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CaretLeft, CaretRight, Check, Funnel } from '@phosphor-icons/react';
import Select from '../../components/ui/Select';
import type { Enquiry } from '../../types/types-index';
import { journeyBadge } from './AdminEnquiryCommon';

type BookingFilter = 'all' | 'booked' | 'not_booked';

interface AdminEnquiryNavigatorProps {
  current: Enquiry;
  all: Enquiry[];
  onSelect: (enquiry: Enquiry) => void;
}

const arrowBtn =
  'inline-flex items-center justify-center h-9 w-9 shrink-0 rounded-md border-2 border-background-warm bg-background text-dark ' +
  'hover:text-primary hover:border-primary/50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ' +
  'disabled:hover:text-dark disabled:hover:border-background-warm';

const FILTER_LABELS: Record<BookingFilter, string> = {
  all: 'All',
  booked: 'Booked',
  not_booked: 'Not booked',
};

const isBooked = (e: Enquiry) => !!e.booking_id;

function optionLabel(e: Enquiry): string {
  const seat = e.group_size && e.group_size > 1 ? ` (${e.group_seq}/${e.group_size})` : '';
  return `${e.full_name}${seat} · ${journeyBadge(e).label}`;
}

export default function AdminEnquiryNavigator({ current, all, onSelect }: AdminEnquiryNavigatorProps) {
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Everyone on this trip, unfiltered — drives the counts and whether the bar shows at all.
  const tripPeople = useMemo(() => {
    if (!current.trip_id) return [];
    return all
      .filter(e => e.trip_id === current.trip_id)
      .sort((a, b) => a.full_name.localeCompare(b.full_name) || (a.group_seq ?? 0) - (b.group_seq ?? 0));
  }, [all, current.trip_id]);

  // What the arrows and dropdown walk through. The current person is kept even when
  // they don't match the filter, so the dropdown still has something selected.
  const people = useMemo(() => {
    if (filter === 'all') return tripPeople;
    return tripPeople.filter(e => e.id === current.id || (filter === 'booked' ? isBooked(e) : !isBooked(e)));
  }, [tripPeople, filter, current.id]);

  const counts = useMemo(() => {
    const booked = tripPeople.filter(isBooked).length;
    return { all: tripPeople.length, booked, not_booked: tripPeople.length - booked } satisfies Record<BookingFilter, number>;
  }, [tripPeople]);

  // Close the filter menu on an outside click or Escape.
  useEffect(() => {
    if (!filterOpen) return;
    const onDown = (ev: MouseEvent | TouchEvent) => {
      if (filterRef.current && !filterRef.current.contains(ev.target as Node)) setFilterOpen(false);
    };
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setFilterOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [filterOpen]);

  if (tripPeople.length < 2) return null;

  const index = people.findIndex(e => e.id === current.id);
  const prev = index > 0 ? people[index - 1] : null;
  const next = index >= 0 && index < people.length - 1 ? people[index + 1] : null;
  const filtered = filter !== 'all';

  return (
    <div className="flex items-center gap-2 min-w-0" role="group" aria-label="Browse enquiries on this trip">
      <button
        type="button"
        className={arrowBtn}
        onClick={() => prev && onSelect(prev)}
        disabled={!prev}
        aria-label={prev ? `Previous: ${prev.full_name}` : 'No previous enquiry'}
        title={prev ? `Previous: ${prev.full_name}` : undefined}
      >
        <CaretLeft size={16} aria-hidden="true" />
      </button>
      <div className="w-56 sm:w-72 min-w-0">
        <Select
          size="sm"
          value={index >= 0 ? current.id : ''}
          options={people.map(e => ({ value: e.id, label: optionLabel(e) }))}
          placeholder="Choose a traveller"
          onChange={id => {
            const picked = people.find(e => e.id === id);
            if (picked && picked.id !== current.id) onSelect(picked);
          }}
        />
      </div>
      <button
        type="button"
        className={arrowBtn}
        onClick={() => next && onSelect(next)}
        disabled={!next}
        aria-label={next ? `Next: ${next.full_name}` : 'No next enquiry'}
        title={next ? `Next: ${next.full_name}` : undefined}
      >
        <CaretRight size={16} aria-hidden="true" />
      </button>

      {/* Filter: Booked / Not booked */}
      <div className="relative shrink-0" ref={filterRef}>
        <button
          type="button"
          onClick={() => setFilterOpen(o => !o)}
          aria-haspopup="menu"
          aria-expanded={filterOpen}
          aria-label={filtered ? `Filter travellers: ${FILTER_LABELS[filter]}` : 'Filter travellers'}
          title={filtered ? `Showing: ${FILTER_LABELS[filter]}` : 'Filter travellers'}
          className={`${arrowBtn} relative ${filtered ? '!border-primary !text-primary !bg-primary/10' : ''}`}
        >
          <Funnel size={16} weight={filtered ? 'fill' : 'regular'} aria-hidden="true" />
          {filtered && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-primary border-2 border-white" aria-hidden="true" />}
        </button>
        {filterOpen && (
          <div
            role="menu"
            aria-label="Filter travellers by booking"
            className="absolute right-0 top-full mt-1.5 z-30 min-w-[11rem] rounded-lg border border-background-warm bg-white p-1 shadow-card"
          >
            {(['all', 'booked', 'not_booked'] as BookingFilter[]).map(key => (
              <button
                key={key}
                type="button"
                role="menuitemradio"
                aria-checked={filter === key}
                onClick={() => { setFilter(key); setFilterOpen(false); }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-md text-sm font-button text-left transition-colors ${
                  filter === key ? 'bg-primary/10 text-primary font-semibold' : 'text-dark hover:bg-background'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="w-4 inline-flex justify-center">{filter === key && <Check size={14} weight="bold" aria-hidden="true" />}</span>
                  {FILTER_LABELS[key]}
                </span>
                <span className="text-xs text-dark-muted tabular-nums">{counts[key]}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <span className="hidden sm:inline text-xs text-dark-muted whitespace-nowrap">
        {index + 1} of {people.length}
      </span>
    </div>
  );
}
