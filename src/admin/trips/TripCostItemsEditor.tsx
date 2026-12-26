import { useState } from 'react';
import { Plus, Trash as Trash2 } from '@phosphor-icons/react';
import Select from '../../components/ui/Select';
import type { TripCostItem, TripCostBasis, TripOption } from '../../types/types-index';
import { resolveCostItem } from '../../utils/tripFinance';
import { formatPrice } from '../../utils/utils-index';
import { inputClass } from './useTripFormModal';
import { cardIconBtn, quickChip } from '../../components/ui/cardControls';

// Layout: compact rows (Name, ₹, delete) with the "Charged" switch under each,
// the total beside the heading and one line of quick-add chips. Labels are kept
// as <label> because the modal's "Search fields" box scans them.
//
// Generic "Other Trip Costs" editor for the Finances & Profit tab.
//
// Every line is just: Name + How it's charged + Rate (+ headcount when only
// some travelers take part). Three ways to charge, nothing else to learn:
//   Lump sum        — Ad / Promotion, Transport, Stay, Parking, Toll
//   Per traveler    — Entry Ticket, Traveler Kit, Food (x every booked traveler, follows bookings live)
//   Selected people — Water Activities, Jatayu (you type how many opted in)

interface Preset {
  name: string;
  basis: TripCostBasis;
}

// One-tap starters — purely a convenience, every field stays editable.
const PRESETS: Preset[] = [
  { name: 'Ad / Promotion', basis: 'fixed' },
  { name: 'Entry Ticket', basis: 'per_traveler' },
  { name: 'Traveler Kit', basis: 'per_traveler' },
  { name: 'Transport', basis: 'fixed' },
  { name: 'Stay', basis: 'fixed' },
  { name: 'Food', basis: 'per_traveler' },
  { name: 'Parking', basis: 'fixed' },
  { name: 'Toll', basis: 'fixed' },
  { name: 'Activity', basis: 'per_selected' },
];

const BASIS_OPTIONS: { value: TripCostBasis; label: string }[] = [
  { value: 'fixed', label: 'Lump sum' },
  { value: 'per_traveler', label: 'Per traveler' },
  { value: 'per_selected', label: 'Selected people' },
];

let idCounter = 0;
const newId = () => `ci_${Date.now().toString(36)}_${(idCounter++).toString(36)}`;

interface TripCostItemsEditorProps {
  items: TripCostItem[];
  travelerCount: number;
  // The trip's public options (Water Activities, Jatayu, ...). A "Selected
  // people only" line can be linked to one so its headcount is COUNTED from
  // what travelers actually picked when booking, instead of typed in.
  options?: TripOption[];
  // option id -> how many booked travelers picked it.
  optionCounts?: Record<string, number>;
  onChange: (items: TripCostItem[]) => void;
  // Sits inside the "Ulaa's Costs" section instead of being its own block.
  embedded?: boolean;
}

export default function TripCostItemsEditor({ items, travelerCount, options = [], optionCounts = {}, onChange, embedded = false }: TripCostItemsEditorProps) {
  const update = (id: string, patch: Partial<TripCostItem>) =>
    onChange(items.map(it => (it.id === id ? { ...it, ...patch } : it)));
  const remove = (id: string) => onChange(items.filter(it => it.id !== id));
  // The row just added: a preset focuses its amount, a custom line its name.
  const [added, setAdded] = useState({ id: '', custom: false });
  const add = (preset?: Preset) => {
    const id = newId();
    setAdded({ id, custom: !preset });
    onChange([
      { id, name: preset?.name ?? '', basis: preset?.basis ?? 'fixed', rate: null, quantity: null },
      ...items,
    ]);
  };

  // A preset already in the list is not offered again.
  const used = new Set(items.map(it => it.name.trim().toLowerCase()));
  const presets = PRESETS.filter(p => !used.has(p.name.toLowerCase()));
  const Heading = embedded ? 'h5' : 'h4';

  const total = items.reduce((sum, it) => sum + resolveCostItem(it, travelerCount, optionCounts).amount, 0);

  return (
    <div className="md:col-span-2 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Heading className="text-sm font-semibold text-dark">Other Trip Costs</Heading>
        <span className="text-base font-semibold text-primary whitespace-nowrap">{formatPrice(total)}</span>
      </div>

      {/* One line that scrolls sideways */}
      <div role="group" aria-label="Quick add" className="flex gap-2 overflow-x-auto py-1.5">
        {presets.map(p => (
          <button key={p.name} type="button" onClick={() => add(p)} className={`${quickChip} border-background-warm bg-background text-dark hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary`}>
            + {p.name}
          </button>
        ))}
        <button type="button" onClick={() => add()} className={`${quickChip} border-primary text-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary`}>
          <Plus size={13} aria-hidden="true" /> Custom line
        </button>
      </div>

      {items.length > 0 && (
        <div className="divide-y divide-background-warm">
          {items.map(it => {
            const r = resolveCostItem(it, travelerCount, optionCounts);
            const linkedOption = it.basis === 'per_selected' && it.option_id ? options.find(o => o.id === it.option_id) : undefined;
            const overCount = it.basis === 'per_selected' && !it.option_id && (it.quantity || 0) > travelerCount && travelerCount > 0;
            const fixed = it.basis === 'fixed';
            const typed = it.basis === 'per_selected' && !it.option_id;
            return (
              <div key={it.id} className="space-y-2 py-3 first:pt-0">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`ci-name-${it.id}`} className="sr-only">Name</label>
                    <input
                      id={`ci-name-${it.id}`}
                      autoFocus={added.custom && it.id === added.id}
                      value={it.name}
                      onChange={e => update(it.id, { name: e.target.value })}
                      className={inputClass}
                      placeholder="Name"
                    />
                  </div>
                  <div className="relative w-28 shrink-0 sm:w-40">
                    <label htmlFor={`ci-rate-${it.id}`} className="sr-only">{fixed ? 'Amount (₹)' : 'Rate per person (₹)'}</label>
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-dark-muted pointer-events-none" aria-hidden="true">₹</span>
                    <input
                      id={`ci-rate-${it.id}`}
                      autoFocus={!added.custom && it.id === added.id}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={it.rate ?? ''}
                      onChange={e => update(it.id, { rate: e.target.value === '' ? null : +e.target.value })}
                      className={`${inputClass} pl-7`}
                      placeholder={fixed ? '0' : 'Each'}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(it.id)}
                    className={`${cardIconBtn} text-primary hover:text-primary-dark hover:bg-primary/5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                    aria-label={`Remove ${it.name || 'cost line'}`}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>

                {/* How it is charged: one joined bar */}
                <div role="group" aria-label="Charged" className="grid grid-cols-3 gap-0.5 rounded-md bg-background-warm p-0.5">
                  {BASIS_OPTIONS.map(b => {
                    const on = it.basis === b.value;
                    return (
                      <button
                        key={b.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => update(it.id, { basis: b.value })}
                        className={`relative after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] h-8 sm:h-9 rounded-md px-2 text-xs sm:text-sm font-medium transition-colors ${on ? 'bg-primary text-white shadow-card' : 'text-dark hover:bg-white'} outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>

                {it.basis === 'per_selected' && options.length > 0 && (
                  <div className="flex items-center gap-2">
                    <label htmlFor={`ci-opt-${it.id}`} className="shrink-0 text-xs text-dark-muted">Headcount from</label>
                    <div className="min-w-0 flex-1 sm:max-w-64">
                      <Select
                        inputId={`ci-opt-${it.id}`}
                        size="sm"
                        value={it.option_id ?? ''}
                        onChange={val => update(it.id, { option_id: val || null })}
                        options={[
                          { value: '', label: 'Typed by hand' },
                          ...options.map(o => ({ value: o.id, label: `${o.name || 'Unnamed option'} (bookings)` })),
                        ]}
                      />
                    </div>
                  </div>
                )}

                {!fixed && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {typed ? (
                      <div className="flex items-center gap-2">
                        <label htmlFor={`ci-qty-${it.id}`} className="text-xs text-dark-muted">People</label>
                        <div className="w-20">
                          <input
                            id={`ci-qty-${it.id}`}
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={it.quantity ?? ''}
                            onChange={e => update(it.id, { quantity: e.target.value === '' ? null : +e.target.value })}
                            className={inputClass}
                            placeholder="0"
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-dark-muted">
                        {r.qty} traveler{r.qty === 1 ? '' : 's'}{linkedOption ? ` picked ${linkedOption.name}` : ''}
                      </span>
                    )}
                    <span className="ml-auto text-sm font-semibold text-dark whitespace-nowrap">
                      {r.qty} × {formatPrice(r.rate)} = {formatPrice(r.amount)}
                    </span>
                  </div>
                )}

                {overCount && (
                  <p className="text-xs text-warning-fg bg-warning-bg border border-warning-border rounded-md px-3 py-2">
                    {it.quantity} people selected, but only {travelerCount} are booked.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
