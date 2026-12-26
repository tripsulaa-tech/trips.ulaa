import { formatPrice } from '../../utils/utils-index';
import { computeTripFinanceSummary } from '../../utils/tripFinance';
import type { TripFinance, TripOption } from '../../types/types-index';
import type { TripRevenue } from './useTripFinanceData';
import { inputClass } from './useTripFormModal';
import TripCostItemsEditor from './TripCostItemsEditor';
import TripOrganiserExpensesEditor from './TripOrganiserExpensesEditor';

// Same responsive grids the Add/Edit Trip modal uses for groups of short
// fields (kept identical so this panel looks the same wherever it appears).
const FIELD_GRID_BASE =
  'md:col-span-2 grid gap-x-3 sm:gap-x-4 gap-y-4 items-start ' +
  '[&>div>label]:flex [&>div>label]:items-end [&>div>label]:min-h-10 sm:[&>div>label]:min-h-0';
const FIELD_GRID_4 = `${FIELD_GRID_BASE} grid-cols-2 md:grid-cols-4`;
const FIELD_GRID_3 = `${FIELD_GRID_BASE} grid-cols-2 sm:grid-cols-3`;

/** Label that shows a short word on phones and the full text from `sm` up. */
function ShortLabel({ full, short }: { full: string; short: string }) {
  return (
    <>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{full}</span>
    </>
  );
}

interface TripFinanceEditorProps {
  finance: TripFinance;
  onChange: (next: TripFinance) => void;
  /** The trip's add-on options, so a cost line can be linked to one. */
  options: TripOption[];
  /** Real booking numbers. Null = nothing real to use yet, fall back to `estimate`. */
  revenue: TripRevenue | null;
  /** Seats x regular price, only used while `revenue` is null. */
  estimate: { seats: number; price: number };
}

/** The whole "Finances & Profit" form: Ulaa's costs, agency, child fare,
 *  organiser expenses, notes and the live Profit Summary. Shared by the
 *  Add/Edit Trip modal's tab and the Trip Finance page's edit dialog, so the
 *  two are always the same form. Renders a fragment of grid children — wrap it
 *  in `grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4`. */
export default function TripFinanceEditor({ finance, onChange, options, revenue, estimate }: TripFinanceEditorProps) {
  const travelers = revenue ? revenue.bookedCount : estimate.seats;
  const agencyPerHead = finance.agency_amount_type === 'per_traveler';
  const agencyTotal = (finance.agency_amount || 0) * (agencyPerHead ? travelers : 1);

  return (
    <>
      <p className="md:col-span-2 text-xs text-warning-fg">Private. Never shown publicly.</p>

      <div className="md:col-span-2">
        <h4 className="text-sm font-semibold text-dark mb-1">Ulaa's Costs</h4>
        <p className="text-xs text-dark-muted">What Ulaa spends.</p>
      </div>
      <TripCostItemsEditor
        embedded
        items={finance.cost_items || []}
        travelerCount={revenue ? revenue.bookedCount : estimate.seats}
        options={options}
        optionCounts={revenue?.optionCounts ?? {}}
        onChange={cost_items => onChange({ ...finance, cost_items })}
      />

      {/* Same compact shape as a cost line: Name + ₹, then how it is charged */}
      <div className="md:col-span-2 space-y-2 pt-2 border-t border-background-warm">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-dark">On-Ground Agency</h4>
            <p className="text-xs text-dark-muted">Local partner, paid by Ulaa.</p>
          </div>
          <span className="text-base font-semibold text-primary whitespace-nowrap">{formatPrice(agencyTotal)}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="trip-agency-name" className="sr-only">Agency name</label>
            <input
              id="trip-agency-name"
              value={finance.agency_name}
              onChange={e => onChange({ ...finance, agency_name: e.target.value })}
              className={inputClass}
              placeholder="Agency name"
            />
          </div>
          <div className="relative w-32 shrink-0 sm:w-40">
            <label htmlFor="trip-agency-amount" className="sr-only">{agencyPerHead ? 'Amount paid per person (₹)' : 'Amount paid in total (₹)'}</label>
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-dark-muted pointer-events-none" aria-hidden="true">₹</span>
            <input
              id="trip-agency-amount"
              type="number"
              min={0}
              inputMode="numeric"
              value={finance.agency_amount ?? ''}
              onChange={e => onChange({ ...finance, agency_amount: e.target.value === '' ? null : +e.target.value })}
              className={`${inputClass} pl-7`}
              placeholder={agencyPerHead ? 'Each' : '0'}
            />
          </div>
        </div>
        <div role="group" aria-label="Payment type" className="grid grid-cols-2 gap-0.5 rounded-md bg-background-warm p-0.5">
          {([['fixed', 'Lump sum'], ['per_traveler', 'Per traveler']] as const).map(([type, label]) => {
            const on = finance.agency_amount_type === type;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={on}
                onClick={() => onChange({ ...finance, agency_amount_type: type })}
                className={`relative after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] h-8 sm:h-9 rounded-md px-2 text-xs sm:text-sm font-medium transition-colors ${on ? 'bg-primary text-white shadow-card' : 'text-dark hover:bg-white'} outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
              >
                {label}
              </button>
            );
          })}
        </div>
        {agencyPerHead && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-dark-muted">{travelers} traveler{travelers === 1 ? '' : 's'}</span>
            <span className="ml-auto text-sm font-semibold text-dark whitespace-nowrap">
              {travelers} × {formatPrice(finance.agency_amount || 0)} = {formatPrice(agencyTotal)}
            </span>
          </div>
        )}
      </div>

      <div className="md:col-span-2 pt-2 border-t border-background-warm">
        <h4 className="text-sm font-semibold text-dark mb-1">Child Fare</h4>
        <p className="text-xs text-dark-muted">One rate per child.</p>
      </div>
      <div className={FIELD_GRID_4}>
        <div>
          <label htmlFor="trip-child-fare-amount" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Amount (₹)" short="Amount (₹)" /></label>
          <input
            id="trip-child-fare-amount"
            type="number"
            min={0}
            value={finance.child_fare_amount ?? ''}
            onChange={e => onChange({ ...finance, child_fare_amount: e.target.value === '' ? null : +e.target.value })}
            aria-describedby="trip-child-fare-amount-hint"
            className={inputClass}
            placeholder="e.g. 8000"
          />
          <p id="trip-child-fare-amount-hint" className="text-xs text-dark-muted mt-1">
            Per child.
          </p>
        </div>
        <div>
          <label htmlFor="trip-child-fare-vendor" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Vendor Amount (₹)" short="Vendor (₹)" /></label>
          <input
            id="trip-child-fare-vendor"
            type="number"
            min={0}
            value={finance.child_fare_vendor_amount ?? ''}
            onChange={e => onChange({ ...finance, child_fare_vendor_amount: e.target.value === '' ? null : +e.target.value })}
            aria-describedby="trip-child-fare-vendor-hint"
            className={inputClass}
            placeholder="e.g. 7000"
          />
          <p id="trip-child-fare-vendor-hint" className="text-xs text-dark-muted mt-1">
            Paid to agency.
          </p>
        </div>
        <div>
          <label htmlFor="trip-child-fare-entry-ticket" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Entry Ticket Cost (₹)" short="Entry Ticket (₹)" /></label>
          <input
            id="trip-child-fare-entry-ticket"
            type="number"
            min={0}
            value={finance.child_fare_entry_ticket_cost ?? ''}
            onChange={e => onChange({ ...finance, child_fare_entry_ticket_cost: e.target.value === '' ? null : +e.target.value })}
            className={inputClass}
            placeholder="Per child"
          />
        </div>
        <div>
          <label htmlFor="trip-child-fare-kit" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Kit Cost (₹)" short="Kit (₹)" /></label>
          <input
            id="trip-child-fare-kit"
            type="number"
            min={0}
            value={finance.child_fare_kit_cost ?? ''}
            onChange={e => onChange({ ...finance, child_fare_kit_cost: e.target.value === '' ? null : +e.target.value })}
            aria-describedby="trip-child-fare-kit-hint"
            className={inputClass}
            placeholder="Per child"
          />
          <p id="trip-child-fare-kit-hint" className="text-xs text-dark-muted mt-1">
            0 = no kit.
          </p>
        </div>
      </div>

      <div className="md:col-span-2 pt-2 border-t border-background-warm">
        <div className="flex items-center justify-between gap-3 mb-1">
          <h4 className="text-sm font-semibold text-dark">Trip Organiser's Expenses</h4>
          <span className="text-base font-semibold text-primary whitespace-nowrap">
            {formatPrice((finance.organiser_expenses || []).reduce((sum, it) => sum + Math.max(0, it.amount || 0), 0))}
          </span>
        </div>
        <p className="text-xs text-dark-muted">Actual amounts.</p>
      </div>
      <div className={FIELD_GRID_3}>
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="trip-organiser-name" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Name" short="Name" /></label>
          <input
            id="trip-organiser-name"
            value={finance.organiser_name}
            onChange={e => onChange({ ...finance, organiser_name: e.target.value })}
            className={inputClass}
            placeholder="e.g. Rahul"
          />
          <p className="text-xs text-dark-muted mt-1">Runs it on ground.</p>
        </div>
      </div>
      <TripOrganiserExpensesEditor
        items={finance.organiser_expenses || []}
        onChange={organiser_expenses => onChange({ ...finance, organiser_expenses })}
      />
      <div className="md:col-span-2">
        <label htmlFor="trip-finance-notes" className="block text-sm font-medium text-dark mb-1">Notes</label>
        <textarea
          id="trip-finance-notes"
          value={finance.notes}
          onChange={e => onChange({ ...finance, notes: e.target.value })}
          rows={3}
          className={`${inputClass} resize-none`}
          placeholder="Payment terms, receipts, anything worth remembering about this trip's money"
        />
        <p className="text-xs text-dark-muted mt-1">Not shown to travelers.</p>

      </div>

      {(() => {
        // Prefer real revenue (sum of actual bookings' total_amount)
        // whenever we have it. Falls back to booked seats x regular
        // price only while that fetch is loading or for a brand-new
        // trip with nothing booked yet — see useTripFinanceData.
        const usingReal = !!revenue;
        const s = revenue
          ? computeTripFinanceSummary(finance, revenue.bookedCount, revenue.totalRevenue, revenue.childFareCount, revenue.optionCounts, revenue.retainedRevenue)
          : computeTripFinanceSummary(finance, estimate.seats, estimate.price * estimate.seats);
        return (
          <div className="md:col-span-2 bg-background-warm/60 rounded-md p-4 space-y-1.5 text-sm">
            <h4 className="text-sm font-semibold text-dark mb-1">Profit Summary <span className="font-normal text-dark-muted text-xs">
              {usingReal
                ? `(${s.travelerCount} booking${s.travelerCount === 1 ? '' : 's'})`
                : `(${s.travelerCount} seats, estimate)`}
            </span></h4>
            <div className="flex justify-between"><span className="text-dark-muted">Total Revenue</span><span className="text-dark font-medium">{formatPrice(s.totalRevenue)}</span></div>
            {s.retainedRevenue > 0 && (
              <div className="flex justify-between"><span className="text-dark-muted">Kept from cancelled / no-show bookings</span><span className="text-dark font-medium">+ {formatPrice(s.retainedRevenue)}</span></div>
            )}
            <div className="flex justify-between border-t border-background-warm pt-1.5"><span className="text-dark-muted">Ulaa's Total Costs</span><span className="text-dark font-medium">{formatPrice(s.ulaaCosts)}</span></div>
            <div className="flex justify-between pl-4 text-xs"><span className="text-dark-muted">Agency Cost</span><span className="text-dark-muted">{formatPrice(s.agencyCost)}</span></div>
            {s.costItems.map(c => (
              <div key={c.id} className="flex justify-between pl-4 text-xs"><span className="text-dark-muted">{c.name || 'Unnamed cost'}{c.basis !== 'fixed' ? ` (${c.qty} × ${formatPrice(c.rate)})` : ''}</span><span className="text-dark-muted">{formatPrice(c.amount)}</span></div>
            ))}
            {s.childFareCount > 0 && (
              <>
                <div className="flex justify-between pl-4 text-xs"><span className="text-dark-muted">Child Fare Costs ({s.childFareCount})</span><span className="text-dark-muted">{formatPrice(s.childFareCosts)}</span></div>
                <div className="flex justify-between pl-8 text-xs"><span className="text-dark-muted">Vendor</span><span className="text-dark-muted">{formatPrice(s.childFareVendorCost)}</span></div>
                <div className="flex justify-between pl-8 text-xs"><span className="text-dark-muted">Entry Ticket</span><span className="text-dark-muted">{formatPrice(s.childFareEntryTicketCost)}</span></div>
                <div className="flex justify-between pl-8 text-xs"><span className="text-dark-muted">Kit</span><span className="text-dark-muted">{formatPrice(s.childFareKitCost)}</span></div>
              </>
            )}
            <div className="flex justify-between border-t border-background-warm pt-1.5"><span className="text-dark-muted">Trip Organiser's Expenses</span><span className="text-dark font-medium">{formatPrice(s.organiserCosts)}</span></div>
            {s.organiserItems.map(c => (
              <div key={c.id} className="flex justify-between pl-4 text-xs"><span className="text-dark-muted">{c.name || 'Unnamed expense'}</span><span className="text-dark-muted">{formatPrice(c.amount)}</span></div>
            ))}
            <div className="flex justify-between border-t border-background-warm pt-1.5"><span className="text-dark-muted">Total Costs</span><span className="text-dark font-medium">{formatPrice(s.totalCosts)}</span></div>
            <div className="flex justify-between border-t-2 border-primary/30 pt-1.5 text-base"><span className="font-semibold text-dark">Net Profit</span><span className={`font-bold ${s.netProfit >= 0 ? 'text-success-fg' : 'text-danger-fg'}`}>{formatPrice(s.netProfit)}</span></div>
            <div className="flex justify-between text-xs"><span className="text-dark-muted">Profit per Traveler</span><span className="text-dark-muted">{formatPrice(Math.round(s.profitPerPerson))}</span></div>
          </div>
        );
      })()}
    </>
  );
}
