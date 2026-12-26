// Previous / next arrows + a dropdown + a filter icon on the Enquiry Details page, so an
// admin can walk through everyone on the same trip without going back to the Enquiries
// list. The people are the other enquiries on this enquiry's trip, A to Z by name (group
// seats stay in seat order). The filter icon narrows that list to travellers who are
// Booked (have a Booking ID) or Not booked yet. The person being viewed always stays in
// the list, so the dropdown never goes blank. Hidden when the enquiry has no trip or is
// the only one on it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CaretLeft, CaretRight, Funnel } from '@phosphor-icons/react';
import Select from '../../components/ui/Select';
import IconButton from '../../components/ui/IconButton';
import { useIsPhone } from '../../hooks/useIsPhone';
import FilterDropdown from './AdminFilterDropdown';
import type { Enquiry } from '../../types/types-index';
import { journeyBadge } from './AdminEnquiryCommon';

type BookingFilter = 'all' | 'booked' | 'not_booked';

// One white bar like the tab bar below it: no outlines inside, only the picker is tinted.
const BAR_BUTTON = '!rounded-md !border-0 !bg-transparent !text-primary hover:!bg-background-warm disabled:hover:!bg-transparent';

interface AdminEnquiryNavigatorProps {
  current: Enquiry;
  all: Enquiry[];
  onSelect: (enquiry: Enquiry) => void;
}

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
  const phone = useIsPhone();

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
  // (Phones use the shared bottom sheet, which closes itself.)
  useEffect(() => {
    if (!filterOpen || phone) return;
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
  }, [filterOpen, phone]);

  if (tripPeople.length < 2) return null;

  const index = people.findIndex(e => e.id === current.id);
  const prev = index > 0 ? people[index - 1] : null;
  const next = index >= 0 && index < people.length - 1 ? people[index + 1] : null;
  const filtered = filter !== 'all';

  return (
    <div className="flex items-center gap-1 min-w-0 w-full sm:w-auto bg-white rounded-lg p-1 shadow-card" role="group" aria-label="Browse enquiries on this trip">
      <IconButton
        className={BAR_BUTTON}
        onClick={() => prev && onSelect(prev)}
        disabled={!prev}
        aria-label={prev ? `Previous: ${prev.full_name}` : 'No previous enquiry'}
        title={prev ? `Previous: ${prev.full_name}` : undefined}
      >
        <CaretLeft size={16} aria-hidden="true" />
      </IconButton>
      <div className="flex-1 sm:flex-none sm:w-72 min-w-0">
        <Select
          variant="toolbar"
          className="relative !h-8 !min-h-8 !border-0 !bg-background-warm !font-semibold after:absolute after:inset-x-0 after:-inset-y-1.5"
          value={index >= 0 ? current.id : ''}
          options={people.map(e => ({ value: e.id, label: optionLabel(e) }))}
          placeholder="Choose a traveller"
          onChange={id => {
            const picked = people.find(e => e.id === id);
            if (picked && picked.id !== current.id) onSelect(picked);
          }}
        />
      </div>
      <IconButton
        className={BAR_BUTTON}
        onClick={() => next && onSelect(next)}
        disabled={!next}
        aria-label={next ? `Next: ${next.full_name}` : 'No next enquiry'}
        title={next ? `Next: ${next.full_name}` : undefined}
      >
        <CaretRight size={16} aria-hidden="true" />
      </IconButton>

      {/* Filter: Booked / Not booked */}
      <div className="relative shrink-0" ref={filterRef}>
        <IconButton
          className={filtered ? '!rounded-md !border-0 !bg-primary !text-white' : BAR_BUTTON}
          onClick={() => setFilterOpen(o => !o)}
          aria-haspopup="menu"
          aria-expanded={filterOpen}
          aria-label={filtered ? `Filter travellers: ${FILTER_LABELS[filter]}` : 'Filter travellers'}
          title={filtered ? `Showing: ${FILTER_LABELS[filter]}` : 'Filter travellers'}
        >
          <Funnel size={16} weight={filtered ? 'fill' : 'regular'} aria-hidden="true" />
        </IconButton>
        {filterOpen && (
          <FilterDropdown
            align="right"
            title="Filter travellers"
            value={filter}
            onSelect={key => { setFilter(key); setFilterOpen(false); }}
            onClose={() => setFilterOpen(false)}
            options={(['all', 'booked', 'not_booked'] as BookingFilter[]).map(key => ({ key, label: FILTER_LABELS[key], count: counts[key] }))}
          />
        )}
      </div>

      <span className="hidden sm:inline text-xs text-dark-muted whitespace-nowrap px-2">
        {index + 1} of {people.length}
      </span>
    </div>
  );
}
