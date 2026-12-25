import ListSkeleton from '../components/ui/ListSkeleton';
import { pillBtn, pillGroup } from '../components/ui/pillTabs';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CaretDown, MagnifyingGlass, PencilSimple, X } from '@phosphor-icons/react';
import AdminLayout from './AdminLayout';
import DraftConflictNotice from './DraftConflictNotice';
import TripFinancePanel from './trips/TripFinancePanel';
import TripPricingSummary from './trips/TripPricingSummary';
import TripFinanceEditor from './trips/TripFinanceEditor';
import TripPricingEditor from './trips/TripPricingEditor';
import { pricingDraftFrom, pricingFromDraft, type PricingDraft } from './trips/tripPricingDraft';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { outlineBtn } from './salesCredit';
import { isBooked } from './enquiries/AdminEnquiriesShared';
import {
  getEnquiries,
  getAllUpcomingTripsAdmin,
  getAllCompletedTripsAdmin,
  getTripFinanceSnapshots,
  freezeTripFinance,
  updateUpcomingTrip,
  saveTripFinanceSnapshot,
} from '../services/api';
import { computeTripFinanceSummary, emptyTripFinance, foldLegacyCosts, retainedFromCancellations } from '../utils/tripFinance';
import { countOptionSelections } from '../utils/tripOptions';
import { formatDate, formatPrice } from '../utils/utils-index';
import { scrollToTextMatch } from '../utils/scroll';
import {
  useDraftKeeper, modalDraftBase, resolveModalDraft, clearDraft, discardDraft, type ModalDraftValue,
} from '../hooks/useSessionDraft';
import { FORM_INPUT_CLASS as inputClass } from '../constants/formStyles';
import type {
  CompletedTrip,
  Enquiry,
  TripFinance,
  TripFinanceSnapshot,
  TripPricingSnapshot,
  TripRevenueSnapshot,
  UpcomingTrip,
} from '../types/types-index';

type StatusFilter = 'all' | 'upcoming' | 'completed';

interface TripFinanceRow {
  id: string;
  title: string;
  destination: string;
  date: string;
  status: 'upcoming' | 'completed';
  finance: TripFinance | null;
  pricing: TripPricingSnapshot | null;
  revenue: TripRevenueSnapshot | null;
  summary: ReturnType<typeof computeTripFinanceSummary> | null;
  totalSeats: number | null;
  seatsBooked: number | null;
  // false once the upcoming trip is gone: pricing & seats are then edited here
  // and kept in the saved copy.
  hasUpcomingRow: boolean;
  // true = numbers come from the trip's live data; false = the saved copy
  // kept in trip_finance_snapshots (the upcoming trip no longer exists).
  live: boolean;
  capturedAt?: string;
}

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const pricingFromTrip = (t: UpcomingTrip): TripPricingSnapshot => ({
  price: t.price ?? null,
  early_bird_price: t.early_bird_price ?? null,
  early_bird_deadline: t.early_bird_deadline ?? null,
  strike_through_price: t.strike_through_price ?? null,
  advance_amount: t.advance_amount ?? null,
  special_offer_name: t.special_offer_name ?? null,
  special_offer_price: t.special_offer_price ?? null,
  special_offer_date: t.special_offer_date ?? null,
  special_offer_end_date: t.special_offer_end_date ?? null,
  trip_options: t.trip_options ?? null,
});

/** Finds a typed value (e.g. a cost line named "Food") in the dialog's inputs and scrolls to it. */
function scrollToInputValue(container: HTMLElement, query: string): boolean {
  const q = query.trim().toLowerCase();
  const match = Array.from(container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'))
    .find(el => el.type !== 'number' && el.value.toLowerCase().includes(q));
  if (!match) return false;
  const box = container.getBoundingClientRect();
  const at = match.getBoundingClientRect();
  container.scrollTo({ top: container.scrollTop + (at.top - box.top) - container.clientHeight / 2 + match.clientHeight / 2, behavior: 'smooth' });
  const prev = match.style.backgroundColor;
  match.style.transition = 'background-color 0.3s ease';
  match.style.backgroundColor = '#FDE9D9';
  window.setTimeout(() => { match.style.backgroundColor = prev; }, 1500);
  return true;
}

const fmtDate = (d: string) => formatDate(d, { day: 'numeric', month: 'short', year: 'numeric' });

function buildRows(
  upcoming: UpcomingTrip[],
  completed: CompletedTrip[],
  snapshots: TripFinanceSnapshot[],
  enquiries: Enquiry[],
): TripFinanceRow[] {
  const today = todayLocal();
  const upById = new Map(upcoming.map(t => [t.id, t]));
  const doneById = new Map(completed.map(t => [t.id, t]));
  const snapById = new Map(snapshots.map(s => [s.trip_id, s]));
  const ids = new Set<string>([...upById.keys(), ...doneById.keys(), ...snapById.keys()]);

  const rows: TripFinanceRow[] = [];
  ids.forEach(id => {
    const up = upById.get(id);
    const done = doneById.get(id);
    const snap = snapById.get(id);

    const bookings = enquiries.filter(e => e.trip_id === id && isBooked(e));
    const liveRevenue: TripRevenueSnapshot = {
      bookedCount: bookings.length,
      totalRevenue: bookings.reduce((sum, e) => sum + (e.total_amount || 0), 0),
      childFareCount: bookings.filter(e => e.has_child_addon).length,
      optionCounts: countOptionSelections(bookings),
      retainedRevenue: retainedFromCancellations(enquiries.filter(e => e.trip_id === id)),
    };

    // Live data wins while the upcoming trip (or its bookings) still exist;
    // the saved copy takes over once they are gone.
    const live = !!up || bookings.length > 0 || !snap;
    const revenue = live ? liveRevenue : snap?.trip_revenue ?? liveRevenue;
    const finance = (up ? up.trip_finance : snap?.trip_finance) ?? null;
    const pricing = up ? pricingFromTrip(up) : snap?.trip_pricing ?? null;
    const date = up?.start_date ?? done?.trip_date ?? snap?.trip_date ?? '';
    const status: TripFinanceRow['status'] = done || (date && date <= today) ? 'completed' : 'upcoming';

    // A saved copy whose trip was deleted before it ever ran and that never had any
    // money or bookings on it is just a leftover (e.g. a trip that was deleted and
    // re-created under a new title). It adds nothing to the list, so it is hidden.
    const emptyFinance = !finance || computeTripFinanceSummary(
      finance, revenue.bookedCount, revenue.totalRevenue, revenue.childFareCount,
      revenue.optionCounts, revenue.retainedRevenue ?? 0,
    ).totalCosts === 0;
    if (!up && !done && snap && status === 'upcoming' && bookings.length === 0
        && (revenue.totalRevenue ?? 0) === 0 && (revenue.retainedRevenue ?? 0) === 0 && emptyFinance) {
      return;
    }

    rows.push({
      id,
      title: up?.title ?? done?.title ?? snap?.title ?? 'Untitled trip',
      destination: up?.destination ?? done?.destination ?? snap?.destination ?? '',
      date,
      status,
      finance,
      pricing,
      revenue,
      summary: finance
        ? computeTripFinanceSummary(finance, revenue.bookedCount, revenue.totalRevenue, revenue.childFareCount, revenue.optionCounts, revenue.retainedRevenue ?? 0)
        : null,
      totalSeats: up?.total_seats ?? snap?.total_seats ?? null,
      seatsBooked: up?.seats_booked ?? snap?.seats_booked ?? null,
      hasUpcomingRow: !!up,
      live,
      capturedAt: snap?.captured_at,
    });
  });

  return rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

const FINANCE_DRAFT_KEY = 'trip-finance-form';

/** Everything the Finances & Profit pop-up edits for one trip. */
interface FinanceForm { finance: TripFinance; pricing: PricingDraft | null }

/** The pop-up's contents as built from the saved row — what a kept draft is measured against. */
function financeFormFor(row: TripFinanceRow): FinanceForm {
  return {
    finance: foldLegacyCosts(row.finance ?? emptyTripFinance),
    // A finished trip's pricing, seats and packages live only here.
    pricing: row.hasUpcomingRow ? null : pricingDraftFrom(row.pricing, row.totalSeats, row.seatsBooked ?? row.revenue?.bookedCount ?? null),
  };
}

/** Admin → Trips → Trip Finance. One place for every trip's Finances & Profit
 *  and Pricing — upcoming and completed — so the numbers don't disappear once
 *  a trip has finished and its upcoming-trip row is gone. */
import PublishFinance from './PublishFinance';

export default function AdminTripFinance() {
  const [upcoming, setUpcoming] = useState<UpcomingTrip[]>([]);
  const [completed, setCompleted] = useState<CompletedTrip[]>([]);
  const [snapshots, setSnapshots] = useState<TripFinanceSnapshot[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<TripFinance>(emptyTripFinance);
  const [pricingDraft, setPricingDraft] = useState<PricingDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  // The pop-up's contents as they were when it opened: what the kept draft is measured against.
  const [baseline, setBaseline] = useState<FinanceForm | null>(null);
  // A kept draft whose trip's finances changed after the draft was started: held until chosen.
  const [heldDraft, setHeldDraft] = useState<{ recordId: string | null; form: FinanceForm; baseline: FinanceForm } | null>(null);
  // "Search fields" box in the Add/Edit finances dialog, same idea as the Edit Trip dialog's.
  const [modalSearch, setModalSearch] = useState('');
  const [modalSearchNoMatch, setModalSearchNoMatch] = useState(false);
  const modalBodyRef = useRef<HTMLDivElement>(null);
  // Scroll position just before the first search jump, so clearing the search can go back to it.
  const searchOriginScrollRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [enq, up, done, snaps] = await Promise.all([
          getEnquiries(),
          getAllUpcomingTripsAdmin(),
          getAllCompletedTripsAdmin(),
          getTripFinanceSnapshots().catch(() => null),
        ]);
        if (cancelled) return;
        setEnquiries(enq);
        setUpcoming(up);
        setCompleted(done);
        setSnapshots(snaps ?? []);
        setNeedsMigration(snaps === null);
        setLoading(false);

        // Keep the saved copy of every started trip fresh while its upcoming
        // trip still exists, so the last look before deletion is the final one.
        if (snaps !== null) {
          const today = todayLocal();
          for (const t of up.filter(x => x.start_date && x.start_date <= today)) {
            if (cancelled) return;
            try { await freezeTripFinance(t.id); } catch { break; }
          }
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Live: bookings, payments, trip edits and finance saves by anyone show up at once.
  // Read-only on purpose (the freeze above runs only on first load, so this can't trigger itself).
  useLiveRefresh(
    ['enquiries', 'payments', 'upcoming_trips', 'completed_trips', 'trip_finance_snapshots'],
    async () => {
      const [enq, up, done, snaps] = await Promise.all([
        getEnquiries(),
        getAllUpcomingTripsAdmin(),
        getAllCompletedTripsAdmin(),
        getTripFinanceSnapshots().catch(() => null),
      ]);
      setEnquiries(enq);
      setUpcoming(up);
      setCompleted(done);
      if (snaps !== null) setSnapshots(snaps);
    },
    { enabled: !loading },
  );

  const rows = useMemo(() => buildRows(upcoming, completed, snapshots, enquiries), [upcoming, completed, snapshots, enquiries]);
  const editingRow = rows.find(r => r.id === editingId) ?? null;

  const openEdit = (row: TripFinanceRow) => {
    const form = financeFormFor(row);
    openWithForm(row.id, form, form);
  };

  const openWithForm = (rowId: string, form: FinanceForm, formBaseline: FinanceForm) => {
    setDraft(form.finance);
    setPricingDraft(form.pricing);
    setBaseline(formBaseline);
    setSaveError('');
    setModalSearch('');
    setModalSearchNoMatch(false);
    setEditingId(rowId);
  };

  const closeEdit = () => {
    searchOriginScrollRef.current = null;
    setEditingId(null);
    discardDraft(FINANCE_DRAFT_KEY);
  };

  // Reopens the pop-up as it was left when this page is opened again in the same browser tab
  // (or puts the draft on hold if the trip's finances changed since the draft was started).
  const resumeKeptDraft = () => {
    const result = resolveModalDraft<FinanceForm>(FINANCE_DRAFT_KEY, id => {
      const row = rows.find(r => r.id === id);
      return row ? financeFormFor(row) : null;
    });
    if (result.status === 'none' || !result.recordId) return;
    if (result.status === 'stale') setHeldDraft(result);
    else openWithForm(result.recordId, result.form, result.baseline);
  };
  const resumedRef = useRef(false);
  useEffect(() => {
    if (loading || resumedRef.current) return;
    resumedRef.current = true;
    resumeKeptDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, rows]);

  // Keep the pop-up's unsaved edits while they differ from where it started.
  const draftValue = useMemo<ModalDraftValue<FinanceForm>>(
    () => ({ recordId: editingId, form: { finance: draft, pricing: pricingDraft } }),
    [editingId, draft, pricingDraft],
  );
  useDraftKeeper({
    key: FINANCE_DRAFT_KEY,
    value: draftValue,
    base: editingId && baseline ? modalDraftBase(editingId, baseline) : null,
  });

  // Upcoming trip still exists -> its own trip_finance is the source of truth
  // (same field the Edit Trip modal writes), and the saved copy is refreshed
  // from it. Otherwise (trip already finished) the saved copy IS the record.
  const saveEdit = async () => {
    if (!editingRow) return;
    setSaving(true);
    setSaveError('');
    try {
      const up = upcoming.find(t => t.id === editingRow.id);
      if (up) {
        await updateUpcomingTrip(up.id, { trip_finance: draft });
        await freezeTripFinance(up.id).catch(() => {});
        setUpcoming(prev => prev.map(t => (t.id === up.id ? { ...t, trip_finance: draft } : t)));
      } else {
        await saveTripFinanceSnapshot({
          trip_id: editingRow.id,
          title: editingRow.title,
          destination: editingRow.destination || null,
          trip_date: editingRow.date || null,
          trip_finance: draft,
          ...(pricingDraft ? pricingFromDraft(pricingDraft) : {}),
          // A trip with no saved copy yet gets its revenue recorded now.
          ...(snapshots.some(sn => sn.trip_id === editingRow.id) ? {} : { trip_revenue: editingRow.revenue }),
        });
        setSnapshots(await getTripFinanceSnapshots());
      }
      setEditingId(null);
      clearDraft(FINANCE_DRAFT_KEY);
    } catch (err) {
      console.error(err);
      setSaveError('Could not save. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  // Jumps to the first matching section, field label or typed cost-line name as the admin types.
  useEffect(() => {
    if (!editingId) return;
    const timeout = window.setTimeout(() => {
      const query = modalSearch.trim();
      const container = modalBodyRef.current;
      if (!query || !container) {
        setModalSearchNoMatch(false);
        // Search cleared: return to where the admin was before searching.
        if (!query && container && searchOriginScrollRef.current !== null) {
          container.scrollTo({ top: searchOriginScrollRef.current });
        }
        searchOriginScrollRef.current = null;
        return;
      }
      if (searchOriginScrollRef.current === null) searchOriginScrollRef.current = container.scrollTop;
      setModalSearchNoMatch(!(scrollToTextMatch(container, query, 'label, h4, h5') || scrollToInputValue(container, query)));
    }, modalSearch.trim() ? 350 : 0);
    return () => window.clearTimeout(timeout);
  }, [modalSearch, editingId]);

  const counts = useMemo(() => ({
    all: rows.length,
    upcoming: rows.filter(r => r.status === 'upcoming').length,
    completed: rows.filter(r => r.status === 'completed').length,
  }), [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(r =>
      (filter === 'all' || r.status === filter) &&
      (!q || `${r.title} ${r.destination}`.toLowerCase().includes(q)));
  }, [rows, filter, search]);

  const totals = useMemo(() => visible.reduce(
    (acc, r) => r.summary
      ? { revenue: acc.revenue + r.summary.grossRevenue, costs: acc.costs + r.summary.totalCosts, profit: acc.profit + r.summary.netProfit, trips: acc.trips + 1 }
      : acc,
    { revenue: 0, costs: 0, profit: 0, trips: 0 },
  ), [visible]);
  const margin = totals.revenue > 0 ? Math.round((totals.profit / totals.revenue) * 100) : 0;

  const kpis = [
    { label: 'Total Revenue', value: formatPrice(totals.revenue) },
    { label: 'Total Costs', value: formatPrice(totals.costs) },
    { label: 'Net Profit', value: formatPrice(totals.profit), tone: totals.profit >= 0 ? 'text-success-fg' : 'text-danger-fg' },
    { label: 'Profit Margin', value: `${margin}%`, tone: totals.profit >= 0 ? 'text-success-fg' : 'text-danger-fg' },
  ];

  const filters: { id: StatusFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'completed', label: 'Completed' },
  ];

  return (
    <AdminLayout title="Trip Finance" scrollRestorationReady={!loading}>
      {heldDraft && (
        <DraftConflictNotice
          className="mb-4"
          subject={`the finances of "${rows.find(r => r.id === heldDraft.recordId)?.title ?? 'this trip'}"`}
          onRestore={() => {
            if (heldDraft.recordId) openWithForm(heldDraft.recordId, heldDraft.form, heldDraft.baseline);
            setHeldDraft(null);
          }}
          onDiscard={() => { discardDraft(FINANCE_DRAFT_KEY); setHeldDraft(null); }}
        />
      )}
      <div className="space-y-5">
        {needsMigration && (
          <div role="alert" className="rounded-lg bg-warning-bg border border-warning-border text-warning-fg text-sm p-3">
            Finance is not being saved after trips complete yet. Run <span className="font-mono">supabase/migration/add_trip_finance_snapshots.sql</span> once in the Supabase SQL Editor. Until then this tab only shows trips that still exist under Upcoming Trips.
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map(k => (
            <div key={k.label} className="bg-white rounded-lg p-4 shadow-card min-w-0">
              <p className={`font-display text-xl sm:text-2xl font-bold leading-tight truncate ${k.tone ?? 'text-dark'}`}>{k.value}</p>
              <p className="text-dark-muted text-xs font-medium truncate mt-1">{k.label}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-dark-muted -mt-2">
          Totals cover the {totals.trips} {totals.trips === 1 ? 'trip' : 'trips'} below that have finances entered.
        </p>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className={pillGroup} role="group" aria-label="Filter by trip status">
            {filters.map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={pillBtn(filter === f.id)}
              >
                {f.label} <span className="opacity-70">{counts[f.id]}</span>
              </button>
            ))}
          </div>
          <div className="relative sm:ml-auto sm:w-72">
            <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-muted" aria-hidden="true" />
            <label htmlFor="trip-finance-search" className="sr-only">Search trips</label>
            <input
              id="trip-finance-search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search trips"
              className={`${inputClass} pl-9 pr-9`}
            />
            {search && (
              <button
                type="button"
                onClick={() => { setSearch(''); document.getElementById('trip-finance-search')?.focus(); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-dark-muted hover:text-dark hover:bg-background-warm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[36px] min-w-[36px]"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <ListSkeleton rows={4} />
        ) : visible.length === 0 ? (
          <div className="text-center py-16 text-dark-muted bg-white rounded-lg shadow-card">No trips to show.</div>
        ) : (
          <div className="space-y-3">
            {visible.map(r => {
              const open = openId === r.id;
              const s = r.summary;
              const profitTone = s && s.netProfit < 0 ? 'text-danger-fg' : 'text-success-fg';
              return (
                <div key={r.id} className={`bg-white rounded-lg shadow-card overflow-hidden ${s && s.netProfit < 0 ? 'ring-1 ring-danger-border' : ''}`}>
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : r.id)}
                    aria-expanded={open}
                    className="w-full text-left p-4 flex items-center gap-3 hover:bg-background/60 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-h-[44px] sm:min-h-[36px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-dark">{r.title}</span>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-md ${r.status === 'completed' ? 'bg-success-bg text-success-fg' : 'bg-primary/10 text-primary'}`}>
                          {r.status === 'completed' ? 'Completed' : 'Upcoming'}
                        </span>
                      </div>
                      <p className="text-xs text-dark-muted truncate">
                        {[r.destination, r.date ? fmtDate(r.date) : ''].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {s ? (
                      <>
                        <div className="hidden md:grid grid-cols-3 gap-8 text-right">
                          <div><p className="text-sm text-dark">{formatPrice(s.grossRevenue)}</p><p className="text-xs text-dark-muted">Revenue{s.retainedRevenue > 0 ? ' (incl. kept)' : ''}</p></div>
                          <div><p className="text-sm text-dark">{formatPrice(s.totalCosts)}</p><p className="text-xs text-dark-muted">Costs</p></div>
                          <div><p className={`text-sm font-semibold ${profitTone}`}>{formatPrice(s.netProfit)}</p><p className="text-xs text-dark-muted">{s.grossRevenue > 0 ? `${Math.round((s.netProfit / s.grossRevenue) * 100)}% margin` : 'Net profit'}</p></div>
                        </div>
                        <div className="md:hidden text-right">
                          <p className={`text-sm font-semibold ${profitTone}`}>{formatPrice(s.netProfit)}</p>
                          <p className="text-xs text-dark-muted">Net profit</p>
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-dark-muted text-right">No finances entered</span>
                    )}
                    <CaretDown size={16} className={`flex-shrink-0 text-dark-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>

                  {open && (
                    <div className="border-t border-background-warm p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-dark">Finances & Profit</h3>
                          {r.finance && s && (
                            <p className="text-xs text-dark-muted">
                              Commissions are split across {r.revenue?.bookedCount ?? 0} booked travellers. Finalising locks the figures.
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => openEdit(r)} className={outlineBtn}>
                            <PencilSimple size={14} aria-hidden="true" /> {r.finance ? 'Edit finances' : 'Add finances'}
                          </button>
                          {r.finance && s && (
                            <PublishFinance trip={r.id} revenue={s.grossRevenue} costs={s.totalCosts} seats={r.revenue?.bookedCount ?? 0} />
                          )}
                        </div>
                      </div>

                      {r.finance && s ? (
                        <TripFinancePanel
                          finance={r.finance}
                          summary={s}
                          pricing={r.pricing
                            ? <TripPricingSummary pricing={r.pricing} totalSeats={r.totalSeats} optionCounts={r.revenue?.optionCounts} />
                            : <p className="text-dark-muted">No pricing was saved for this trip.</p>}
                        />
                      ) : (
                        <div className="grid gap-3 lg:grid-cols-2">
                          <p className="bg-background rounded-md p-3 text-sm text-dark-muted">No finances were entered for this trip.</p>
                          <section className="bg-background rounded-md p-3 space-y-1 text-sm">
                            <h3 className="text-xs font-medium text-dark-muted mb-1">Pricing</h3>
                            {r.pricing
                              ? <TripPricingSummary pricing={r.pricing} totalSeats={r.totalSeats} optionCounts={r.revenue?.optionCounts} />
                              : <p className="text-dark-muted">No pricing was saved for this trip.</p>}
                          </section>
                        </div>
                      )}

                      <p className="text-xs text-dark-muted">
                        {r.live
                          ? 'Live - updates as bookings, costs and prices change.'
                          : `Saved copy${r.capturedAt ? ` from ${fmtDate(r.capturedAt)}` : ''} - kept after the upcoming trip was removed.`}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        isOpen={!!editingRow}
        onClose={() => !saving && closeEdit()}
        title={editingRow ? `${pricingDraft ? 'Pricing, Finances & Profit' : 'Finances & Profit'} - ${editingRow.title}` : 'Finances & Profit'}
        size="2xl"
        mobileFullScreen
        compactHeader
        bodyRef={modalBodyRef}
        headerContent={
          <div className="relative w-full sm:max-w-xs">
            <label htmlFor="finance-field-search" className="sr-only">Search fields</label>
            <MagnifyingGlass size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-muted pointer-events-none" aria-hidden="true" />
            <input
              id="finance-field-search"
              type="text"
              value={modalSearch}
              onChange={e => setModalSearch(e.target.value)}
              placeholder="Search fields..."
              className="w-full pl-9 pr-9 py-2 rounded-md border-2 border-background-warm bg-background font-body text-dark text-sm focus:border-primary outline-none transition-colors"
            />

            {modalSearch && (
              <button
                type="button"
                onClick={() => { setModalSearch(''); document.getElementById('finance-field-search')?.focus(); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-dark-muted hover:text-dark hover:bg-background-warm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[36px] min-w-[36px]"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        }
        footer={
          <div className="space-y-2">
            {saveError && <p role="alert" className="text-xs text-danger-fg">{saveError}</p>}
            <div className="flex gap-3">
              <Button variant="outline" size="md" className="flex-1 max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]" onClick={closeEdit} disabled={saving}>Cancel</Button>
              <Button variant="primary" size="md" className="flex-1 max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]" onClick={saveEdit} loading={saving}>Save Changes</Button>
            </div>
          </div>
        }
      >
        {modalSearchNoMatch && (
          <p role="status" className="text-xs text-danger-fg -mt-2 mb-3">No matching field found for "{modalSearch}".</p>
        )}
        {editingRow && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {pricingDraft && (
              <div className="md:col-span-2 pb-4 mb-1 border-b border-background-warm">
                <TripPricingEditor value={pricingDraft} onChange={setPricingDraft} />
              </div>
            )}
            <TripFinanceEditor
              finance={draft}
              onChange={setDraft}
              options={pricingDraft ? pricingDraft.trip_options.options : editingRow.pricing?.trip_options?.options ?? []}
              revenue={editingRow.revenue}
              estimate={{ seats: 0, price: 0 }}
            />
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
