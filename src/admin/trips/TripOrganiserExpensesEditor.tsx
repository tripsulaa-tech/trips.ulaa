import { useState } from 'react';
import { Plus, Trash as Trash2 } from '@phosphor-icons/react';
import type { TripOrganiserExpense } from '../../types/types-index';
import { cardIconBtn, quickChip } from '../../components/ui/cardControls';
import { inputClass } from './useTripFormModal';

// "Trip Organiser's Expenses" editor for the Finances & Profit tab. Actual
// amounts, never multiplied by traveler count, so each line is one compact row:
// Name, Amount (₹), delete. The total sits beside the section heading
// (TripFinanceEditor). Labels are kept as <label> because the modal's
// "Search fields" box scans them.

// One-tap starters — purely a convenience, every field stays editable. The
// first four are the fields this editor replaced.
const PRESETS: string[] = [
  'Travel Tickets',
  'Agency Payment',
  'Miscellaneous',
  'Own Entry Ticket',
  'Food',
  'Stay',
  'Transport',
  'Tips',
];

let idCounter = 0;
const newId = () => `oe_${Date.now().toString(36)}_${(idCounter++).toString(36)}`;

interface TripOrganiserExpensesEditorProps {
  items: TripOrganiserExpense[];
  onChange: (items: TripOrganiserExpense[]) => void;
}

export default function TripOrganiserExpensesEditor({ items, onChange }: TripOrganiserExpensesEditorProps) {
  // The row just added: a preset focuses its amount, a custom line its name.
  const [added, setAdded] = useState({ id: '', custom: false });
  const update = (id: string, patch: Partial<TripOrganiserExpense>) =>
    onChange(items.map(it => (it.id === id ? { ...it, ...patch } : it)));
  const remove = (id: string) => onChange(items.filter(it => it.id !== id));
  const add = (name = '') => {
    const id = newId();
    setAdded({ id, custom: !name });
    onChange([{ id, name, amount: null }, ...items]);
  };

  // A preset already in the list is not offered again.
  const used = new Set(items.map(it => it.name.trim().toLowerCase()));
  const presets = PRESETS.filter(name => !used.has(name.toLowerCase()));

  return (
    <div className="md:col-span-2 space-y-2">
      {/* One line that scrolls sideways */}
      <div role="group" aria-label="Quick add" className="flex gap-2 overflow-x-auto py-1.5">
        {presets.map(name => (
          <button key={name} type="button" onClick={() => add(name)} className={`${quickChip} border-background-warm bg-background text-dark hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary`}>
            + {name}
          </button>
        ))}
        <button type="button" onClick={() => add()} className={`${quickChip} border-primary text-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary`}>
          <Plus size={13} aria-hidden="true" /> Custom line
        </button>
      </div>

      {items.map(it => (
        <div key={it.id} className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor={`oe-name-${it.id}`} className="sr-only">Name</label>
            <input
              id={`oe-name-${it.id}`}
              autoFocus={added.custom && it.id === added.id}
              value={it.name}
              onChange={e => update(it.id, { name: e.target.value })}
              className={inputClass}
              placeholder="Name"
            />
          </div>
          <div className="relative w-28 shrink-0 sm:w-40">
            <label htmlFor={`oe-amount-${it.id}`} className="sr-only">Amount (₹)</label>
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-dark-muted pointer-events-none" aria-hidden="true">₹</span>
            <input
              id={`oe-amount-${it.id}`}
              autoFocus={!added.custom && it.id === added.id}
              type="number"
              min={0}
              inputMode="numeric"
              value={it.amount ?? ''}
              onChange={e => update(it.id, { amount: e.target.value === '' ? null : +e.target.value })}
              className={`${inputClass} pl-7`}
              placeholder="0"
            />
          </div>
          <button
            type="button"
            onClick={() => remove(it.id)}
            className={`${cardIconBtn} text-primary hover:text-primary-dark hover:bg-primary/5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
            aria-label={`Remove ${it.name || 'expense line'}`}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
