// Previous / next arrows + a dropdown on the Enquiry Details page, so an admin can
// walk through everyone on the same trip without going back to the Enquiries list.
// The people are the other enquiries on this enquiry's trip, A to Z by name (group
// seats stay in seat order). Hidden when the enquiry has no trip or is the only one.
import { useMemo } from 'react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import Select from '../../components/ui/Select';
import type { Enquiry } from '../../types/types-index';
import { journeyBadge } from './AdminEnquiryCommon';

interface AdminEnquiryNavigatorProps {
  current: Enquiry;
  all: Enquiry[];
  onSelect: (enquiry: Enquiry) => void;
}

const arrowBtn =
  'inline-flex items-center justify-center h-9 w-9 shrink-0 rounded-md border-2 border-background-warm bg-background text-dark ' +
  'hover:text-primary hover:border-primary/50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ' +
  'disabled:hover:text-dark disabled:hover:border-background-warm';

function optionLabel(e: Enquiry): string {
  const seat = e.group_size && e.group_size > 1 ? ` (${e.group_seq}/${e.group_size})` : '';
  return `${e.full_name}${seat} · ${journeyBadge(e).label}`;
}

export default function AdminEnquiryNavigator({ current, all, onSelect }: AdminEnquiryNavigatorProps) {
  const people = useMemo(() => {
    if (!current.trip_id) return [];
    return all
      .filter(e => e.trip_id === current.trip_id)
      .sort((a, b) => a.full_name.localeCompare(b.full_name) || (a.group_seq ?? 0) - (b.group_seq ?? 0));
  }, [all, current.trip_id]);

  if (people.length < 2) return null;

  const index = people.findIndex(e => e.id === current.id);
  const prev = index > 0 ? people[index - 1] : null;
  const next = index >= 0 && index < people.length - 1 ? people[index + 1] : null;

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
      <span className="hidden sm:inline text-xs text-dark-muted whitespace-nowrap">
        {index + 1} of {people.length}
      </span>
    </div>
  );
}
