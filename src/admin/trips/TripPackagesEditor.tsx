import { useState } from 'react';
import { Plus, Trash as Trash2, Star, Check } from '@phosphor-icons/react';
import type { TripOptionsConfig, TripOption, TripPackage } from '../../types/types-index';
import { formatPrice } from '../../utils/utils-index';
import { hasOwnPrice, newOptionId, packageQuote, noPackageBase } from '../../utils/tripOptions';
import { inputClass } from './useTripFormModal';
import { useReorder, moveItem } from '../../components/ui/reorderUtils';
import { ReorderGrip, ReorderArrows } from '../../components/ui/Reorder';
import { addBtn, cardIconBtn, cardTextBtn } from '../../components/ui/cardControls';

// Admin editor for a trip's public packages (Basic / Premium / ...).
//
// Two simple lists:
//   1. Options   — things a traveler can add, with the extra ₹ they pay
//                  (Water Activities +₹1,200, Jatayu +₹900 ...).
//   2. Packages  — named presets that tick some of those options. A
//                  package's price is worked out for you (trip price +
//                  its options), so it can't drift out of sync.
// Layout: each option and package is its own card — options show which packages
// use them, packages show their includes as +₹ chips and end with a live
// "Traveler pays today" bar. Field labels/headings are kept as <label>/<h4>
// because the modal's "Search fields" box scans those.
// What ULAA pays for each option is entered in the Finances & Profit tab
// ("Other Trip Costs" → link a line to the option).

interface TripPackagesEditorProps {
  value: TripOptionsConfig;
  // Trip-level prices, only used to preview the price of a package whose own
  // price is left blank (trip price + options). `earlyBirdPrice` is the
  // trip's early-bird price and `earlyBirdOpen` says whether its deadline
  // hasn't passed yet.
  regularPrice: number;
  earlyBirdPrice: number | null;
  earlyBirdOpen: boolean;
  // Early bird is limited by seats (first N paid), not a date: it is then a
  // trip-level price for every package without its own fixed price.
  earlyBirdSeatLimited?: boolean;
  onChange: (next: TripOptionsConfig) => void;
}

export default function TripPackagesEditor({ value, regularPrice, earlyBirdPrice, earlyBirdOpen, earlyBirdSeatLimited = false, onChange }: TripPackagesEditorProps) {
  const { options, packages } = value;
  // The card just added: its name field takes focus, which scrolls it into view.
  const [addedId, setAddedId] = useState('');

  const patchOption = (id: string, patch: Partial<TripOption>) =>
    onChange({ ...value, options: options.map(o => (o.id === id ? { ...o, ...patch } : o)) });
  const removeOption = (id: string) =>
    onChange({
      options: options.filter(o => o.id !== id),
      packages: packages.map(p => ({ ...p, option_ids: p.option_ids.filter(x => x !== id) })),
    });
  const addOption = () => {
    const id = newOptionId('opt');
    setAddedId(id);
    onChange({ ...value, options: [{ id, name: '', description: '', price: null }, ...options] });
  };

  const patchPackage = (id: string, patch: Partial<TripPackage>) =>
    onChange({ ...value, packages: packages.map(p => (p.id === id ? { ...p, ...patch } : p)) });
  const removePackage = (id: string) => onChange({ ...value, packages: packages.filter(p => p.id !== id) });
  const addPackage = () => {
    const id = newOptionId('pkg');
    setAddedId(id);
    onChange({ ...value, packages: [...packages.slice(0, 1), { id, name: '', description: '', option_ids: [] }, ...packages.slice(1)] });
  };
  // Drag a package's grip (desktop) or use its arrows to change the order travelers see.
  // The first package is the default one travelers land on.
  const packageDrag = useReorder((from, to) => onChange({ ...value, packages: moveItem(packages, from, to) }));
  const toggleOptionInPackage = (pkg: TripPackage, optionId: string) =>
    patchPackage(pkg.id, {
      option_ids: pkg.option_ids.includes(optionId)
        ? pkg.option_ids.filter(x => x !== optionId)
        : [...pkg.option_ids, optionId],
    });

  // The first package is the default one travelers land on.
  const makeDefault = (id: string) => {
    const pkg = packages.find(p => p.id === id);
    if (!pkg) return;
    onChange({ ...value, packages: [pkg, ...packages.filter(p => p.id !== id)] });
  };

  // One-click starter for the most common setup.
  const startBasicPremium = () => {
    const water: TripOption = { id: newOptionId('opt'), name: 'Water Activities', description: '', price: null };
    onChange({
      options: [water],
      packages: [
        { id: newOptionId('pkg'), name: 'Basic', description: 'The trip, without water activities', option_ids: [] },
        { id: newOptionId('pkg'), name: 'Premium', description: 'Everything in Basic, plus water activities', option_ids: [water.id], highlight: true, early_bird: true },
      ],
    });
  };

  // What this package would be charged today (for the preview line).
  const quoteFor = (p: TripPackage) =>
    packageQuote(p, value, {
      ...noPackageBase,
      regular: regularPrice,
      active: earlyBirdPrice != null && earlyBirdOpen ? earlyBirdPrice : regularPrice,
      isEarlyBird: earlyBirdPrice != null && earlyBirdOpen,
      earlyWindowOpen: earlyBirdOpen && !earlyBirdSeatLimited,
      seatLimited: earlyBirdSeatLimited,
      seatDiscount: earlyBirdSeatLimited && earlyBirdPrice != null ? Math.max(0, regularPrice - earlyBirdPrice) : 0,
    });

  const numOrNull = (v: string) => (v === '' ? null : Math.max(0, +v));

  const isEmpty = options.length === 0 && packages.length === 0;

  const iconBtn = `${cardIconBtn} outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 text-primary hover:text-primary-dark hover:bg-primary/5 transition-colors`;
  const pill = (on: boolean) =>
    `inline-flex items-center gap-2 text-sm text-dark cursor-pointer rounded-md border-2 px-3 py-1.5 transition-colors ${on ? 'border-primary/50 bg-primary/5' : 'border-background-warm bg-background hover:border-primary/30'}`;

  // ₹ prefix inside a number field.
  const rupee = <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-dark-muted pointer-events-none" aria-hidden="true">₹</span>;

  return (
    <div className="md:col-span-2 space-y-3 pt-2 border-t border-background-warm">
      <div>
        <h4 className="text-sm font-semibold text-dark">Packages & Options</h4>
      </div>

      {isEmpty && (
        <button type="button" onClick={startBasicPremium} className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}>
          <Plus size={13} aria-hidden="true" /> Add Basic &amp; Premium
        </button>
      )}

      {/* Options */}
      <section className="space-y-2" aria-label="Options">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-dark">Options</h4>
            <p className="text-xs text-dark-muted">Paid extras.</p>
          </div>
          <button type="button" onClick={addOption} className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}>
            <Plus size={13} aria-hidden="true" /> Add option
          </button>
        </div>
        {options.map(o => {
          const usedIn = packages.filter(p => p.option_ids.includes(o.id));
          return (
            <div key={o.id} className="rounded-md border-2 border-background-warm bg-white p-3 shadow-card">
              <div className="grid grid-cols-12 gap-x-3 gap-y-2 items-end">
                <div className="col-span-12 sm:col-span-4">
                  <label htmlFor={`opt-name-${o.id}`} className="block text-sm font-medium text-dark mb-1">Name</label>
                  <input id={`opt-name-${o.id}`} autoFocus={o.id === addedId} value={o.name} onChange={e => patchOption(o.id, { name: e.target.value })} className={inputClass} placeholder="e.g. Water Activities" />
                </div>
                <div className="col-span-12 sm:col-span-5">
                  <label htmlFor={`opt-desc-${o.id}`} className="block text-sm font-medium text-dark mb-1">Short description</label>
                  <input id={`opt-desc-${o.id}`} value={o.description} onChange={e => patchOption(o.id, { description: e.target.value })} className={inputClass} placeholder="e.g. Rafting & kayaking" />
                </div>
                <div className="col-span-9 sm:col-span-2">
                  <label htmlFor={`opt-price-${o.id}`} className="block text-sm font-medium text-dark mb-1">Extra price (₹)</label>
                  <div className="relative">
                    {rupee}
                    <input
                      id={`opt-price-${o.id}`}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={o.price ?? ''}
                      onChange={e => patchOption(o.id, { price: e.target.value === '' ? null : +e.target.value })}
                      className={`${inputClass} pl-7`}
                      placeholder="0"
                    />
                  </div>
                </div>
                <div className="col-span-3 sm:col-span-1 flex justify-end max-sm:mb-1">
                  <button type="button" onClick={() => removeOption(o.id)} className={iconBtn} aria-label={`Remove option ${o.name || ''}`}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <p className="mt-2 text-xs text-dark-muted flex flex-wrap items-center gap-1.5">
                {usedIn.length > 0 ? (
                  <>
                    <span>Included in:</span>
                    {usedIn.map(p => (
                      <span key={p.id} className="rounded-md bg-primary/10 text-primary font-medium px-2 py-0.5">{p.name || 'Unnamed package'}</span>
                    ))}
                  </>
                ) : (
                  <span>Not in any package yet.</span>
                )}
              </p>
            </div>
          );
        })}
      </section>

      {/* Packages */}
      <section className="space-y-2" aria-label="Packages">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-dark">Packages</h4>
            <p className="text-xs text-dark-muted">First one is the default.</p>
          </div>
          <button type="button" onClick={addPackage} className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}>
            <Plus size={13} aria-hidden="true" /> Add package
          </button>
        </div>

        {packages.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 rounded-md bg-background-warm px-3 py-2" aria-label="Packages at a glance">
            <span className="text-xs font-medium text-dark-muted">At a glance:</span>
            {packages.map(p => {
              const q = quoteFor(p);
              return (
                <span key={p.id} className="inline-flex items-center gap-1.5 rounded-md bg-white border border-background-warm px-2.5 py-1 text-xs text-dark">
                  {p.highlight && <Star size={11} weight="fill" className="text-primary" aria-hidden="true" />}
                  <span className="font-medium">{p.name || 'Unnamed'}</span>
                  <span className="text-dark-muted">{q.price != null && q.price > 0 ? formatPrice(q.price) : `+${formatPrice(q.extra)}`}</span>
                </span>
              );
            })}
          </div>
        )}

        {packages.map((p, index) => {
          const q = quoteFor(p);
          const ebDisabled = !p.early_bird || !hasOwnPrice(p);
          return (
            <div key={p.id} {...packageDrag.itemProps(index)} className={`rounded-md border-2 bg-white p-3 sm:p-4 space-y-3 shadow-card transition-all ${p.highlight ? 'border-primary/40' : 'border-background-warm'} ${packageDrag.itemClass(index)}`}>
              {/* Card header, always one row: Default, Popular, move, delete */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <ReorderGrip drag={packageDrag} index={index} count={packages.length} className="-ml-1" />
                {/* Two tabs: where this package sits (Default) and the popularity flag */}
                {index === 0 ? (
                  <span className={`${cardTextBtn} border-primary bg-primary text-white`} title="Travelers land on this package first">
                    <Check size={12} weight="bold" aria-hidden="true" /> Default
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makeDefault(p.id)}
                    title="Move to the top so travelers land on it first"
                    className={`${cardTextBtn} border-primary/30 text-primary hover:bg-primary/5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                  >
                    <span className="sm:hidden">Set default</span>
                    <span className="hidden sm:inline">Make default</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={!!p.highlight}
                  onClick={() => patchPackage(p.id, { highlight: !p.highlight })}
                  title={p.highlight ? 'Tap to remove the "Most popular" badge' : 'Tap to show a "Most popular" badge on this package'}
                  className={`${cardTextBtn} transition-colors ${
                    p.highlight
                      ? 'border-warning-border bg-warning-bg text-warning-fg'
                      : 'border-primary/30 text-primary hover:border-warning-border hover:text-warning-fg'
                  } outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                >
                  <Star size={12} weight={p.highlight ? 'fill' : 'regular'} aria-hidden="true" />
                  <span className="sm:hidden">Popular</span>
                  <span className="hidden sm:inline">Most popular</span>
                </button>
                <div className="flex-1" />
                <ReorderArrows drag={packageDrag} index={index} count={packages.length} className="shrink-0" />
                <button type="button" onClick={() => removePackage(p.id)} className={iconBtn} aria-label={`Remove package ${p.name || ''}`}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-12 gap-x-3 gap-y-3 items-start">
                <div className="col-span-12 sm:col-span-4">
                  <label htmlFor={`pkg-name-${p.id}`} className="block text-sm font-medium text-dark mb-1">Package name</label>
                  <input id={`pkg-name-${p.id}`} autoFocus={p.id === addedId} value={p.name} onChange={e => patchPackage(p.id, { name: e.target.value })} className={inputClass} placeholder="e.g. Premium" />
                  <p className="text-xs text-dark-muted mt-1">Shown to travelers.</p>
                </div>
                <div className="col-span-12 sm:col-span-8">
                  <label htmlFor={`pkg-desc-${p.id}`} className="block text-sm font-medium text-dark mb-1">Short description</label>
                  <input id={`pkg-desc-${p.id}`} value={p.description} onChange={e => patchPackage(p.id, { description: e.target.value })} className={inputClass} placeholder="e.g. Everything in Basic, plus water activities" />
                  <p className="text-xs text-dark-muted mt-1">One line about it.</p>
                </div>
                <div className="col-span-6 sm:col-span-4">
                  <label htmlFor={`pkg-price-${p.id}`} className="block text-sm font-medium text-dark mb-1">Price / person (₹)</label>
                  <div className="relative">
                    {rupee}
                    <input
                      id={`pkg-price-${p.id}`}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={p.price ?? ''}
                      onChange={e => patchPackage(p.id, { price: numOrNull(e.target.value) })}
                      className={`${inputClass} pl-7`}
                      placeholder="Auto"
                    />
                  </div>
                  <p className="text-xs text-dark-muted mt-1">Blank = auto.</p>
                </div>
                <div className="col-span-6 sm:col-span-4">
                  <label htmlFor={`pkg-eb-price-${p.id}`} className="block text-sm font-medium text-dark mb-1">Early-bird (₹)</label>
                  <div className="relative">
                    {rupee}
                    <input
                      id={`pkg-eb-price-${p.id}`}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={p.early_bird_price ?? ''}
                      onChange={e => patchPackage(p.id, { early_bird_price: numOrNull(e.target.value) })}
                      disabled={ebDisabled}
                      className={`${inputClass} pl-7 disabled:opacity-50 disabled:cursor-not-allowed`}
                      placeholder={p.early_bird ? (hasOwnPrice(p) ? 'Early-bird price' : 'Set price first') : 'Off'}
                    />
                  </div>
                  <p className="text-xs text-dark-muted mt-1">{!p.early_bird ? 'Tick below to use.' : hasOwnPrice(p) ? 'For early bookers.' : 'Set price first.'}</p>
                </div>
                <div className="col-span-12 sm:col-span-4 flex flex-wrap gap-2 sm:justify-end">
                  {earlyBirdSeatLimited && (
                    <label
                      className={pill(!!p.early_bird_only)}
                      title="Only for the early-bird seats: shows Most popular and seats left while they last, then greys out as Sold out. Packages without this keep the regular price."
                    >
                      <input type="checkbox" className="w-4 h-4 accent-primary" checked={!!p.early_bird_only} onChange={e => patchPackage(p.id, { early_bird_only: e.target.checked, ...(e.target.checked ? { early_bird: true } : {}) })} />
                      Early-bird seats only
                    </label>
                  )}
                  <label className={pill(!!p.early_bird)}>
                    <input type="checkbox" className="w-4 h-4 accent-primary" checked={!!p.early_bird} onChange={e => patchPackage(p.id, { early_bird: e.target.checked })} />
                    Early-bird price applies
                  </label>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-dark mb-1.5">Includes</p>
                <div className="flex flex-wrap items-center gap-2">
                  {options.length === 0 && <span className="text-xs text-dark-muted">add an option above first</span>}
                  {options.map(o => {
                    const on = p.option_ids.includes(o.id);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleOptionInPackage(p, o.id)}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md border-2 transition-colors ${on ? 'border-primary bg-primary/10 text-primary' : 'border-background-warm bg-background text-dark-muted hover:border-primary/50'} min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                      >
                        {on ? '✓ ' : '+ '}{o.name || 'Unnamed option'}
                        {o.price != null && o.price > 0 && <span className="opacity-70">{formatPrice(o.price)}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live result: exactly what a traveler is charged today */}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md bg-background-warm px-3 py-2.5">
                <span className="text-xs text-dark-muted">Traveler pays today{q.isEarlyBird ? ' (early-bird)' : ''}</span>
                <span className="text-base font-semibold text-dark">
                  {q.price != null && q.price > 0 ? formatPrice(q.price) : `+${formatPrice(q.extra)}`}
                </span>
                {!hasOwnPrice(p) && (
                  <span className="basis-full text-2xs text-dark-muted">Using trip price + options.</span>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
