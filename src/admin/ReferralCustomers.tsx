import SearchInput from '../components/ui/SearchInput';
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { SlidersHorizontal, X } from '@phosphor-icons/react';
import {
  MobilePaginationFooter,
  SortableTh,
  TableHeaderBar,
  TablePagination,
} from '../components/ui/DataTableChrome';
import { paginate, useDragScroll, type SortDirection } from '../components/ui/dataTableUtils';
import { useAdminPageSize } from '../hooks/useAdminPageSize';
import AppSelect from '../components/ui/AppSelect';
import { useConfirm } from '../components/ui/useConfirm';
import { useToast } from '../components/ui/useToast';
import BottomSheet from '../components/ui/BottomSheet';
import { useIsPhone } from '../hooks/useIsPhone';
import { supabase } from '../services/supabase';
import { downloadCsv } from '../utils/utils-index';
import AssignPicker from './enquiries/AssignPicker';
import { usePersistedState } from './usePersistedState';
import { takeEnquiry, type TeamMember } from './enquiries/ownership';
import { Chip } from './enquiries/AdminEnquiryFilterPanel';
import { chipBase, compactFields, field, fillPicker, money, shows, stateChip, type Credit, type Hub } from './salesCredit';

// The Customers tab of Referral Payouts. It is built from the same pieces as the Enquiries page
// (filter boxes, table header with search / rows / Export CSV, sortable columns, page numbers,
// bulk toolbar and the "assign to" picker) so both pages look and behave the same.

const PAGE_KEY = 'referrals';
export const UI_KEY = 'ulaa:admin-referrals:customers';
type UiState = {
  query: string;
  trip: string;
  payment: string;
  credit: string;
  source: string;
  sort: { key: SortKey; dir: SortDirection } | null;
  page: number;
};
const DEFAULT_UI: UiState = { query: '', trip: 'all', payment: 'all', credit: 'all', source: 'all', sort: null, page: 1 };
const BULK_PARALLEL = 4;
const MOVE_NOTE = 'Changed from Referral Payouts';
const BULK_NOTE = 'Bulk change from Referral Payouts';

type Kind = 'credit' | 'handler';
type SortKey = 'name' | 'payment' | 'credit' | 'handler';
type Option = { key: string; label: string; count: number };

const CREDIT_WORDING = {
  heading: 'Give credit to',
  empty: 'Give credit',
  remove: 'Remove credit',
  titleSet: 'Change who gets referral credit',
  titleEmpty: 'Give referral credit to a salesperson',
};
const HANDLER_WORDING = {
  heading: 'Assign to',
  empty: 'Assign',
  remove: 'Unassign (team queue)',
  titleSet: 'Change who handles this customer',
  titleEmpty: 'Assign to a salesperson',
};

const isLive = (r: Credit) => r.state !== 'Paid' && r.state !== 'Excluded';
/** Referral credit can only be given once the customer has paid in full. */
const NEEDS_FULL_PAYMENT = 'Credit can be given only after the customer has paid in full';
const isLocked = (r: Credit) => !!r.paid || r.state === 'Excluded';
const paymentKey = (r: Credit) => (r.fully_paid ? 'paid' : r.trip_id ? 'pending' : 'notrip');
const PAYMENT_RANK: Record<string, number> = { pending: 0, paid: 1, notrip: 2 };

function rpcAssign(id: string, kind: Kind, userId: string | null, note: string) {
  return supabase.rpc('sales_action', {
    p_id: id,
    p_action: kind === 'credit' ? 'Change credit' : 'Assign handler',
    p_note: note,
    p_user: userId,
  });
}

/** Credit or handler for one customer: same menu as the Enquiries table, saves as soon as a person is picked. */
export function RolePicker({
  r,
  kind,
  hub,
  team,
  refresh,
}: {
  r: Credit;
  kind: Kind;
  hub: Hub;
  team: TeamMember[];
  refresh: () => void;
}) {
  const toast = useToast();
  const credit = kind === 'credit';
  const savedId = (credit ? r.seller : r.handler) || null;
  // Show the new person straight away; it is dropped once the fresh data arrives.
  const [pick, setPick] = useState<{ from: string | null; id: string | null } | null>(null);
  const id = pick && pick.from === savedId ? pick.id : savedId;
  const who = id ? (id === hub.me ? 'You' : hub.team.find((t) => t.user_id === id)?.name ?? 'Another login') : null;
  if (isLocked(r))
    return <span className="text-xs text-dark-muted">{who ?? (credit ? '—' : 'Team queue')}</span>;
  // No credit can be given before full payment (a credit already set can still be changed or removed).
  const blockedUnpaid = credit && !r.fully_paid && !id;
  async function assign(next: string | null) {
    if (blockedUnpaid && next) {
      toast.error(NEEDS_FULL_PAYMENT + '.');
      return;
    }
    setPick({ from: savedId, id: next });
    const { error } = await rpcAssign(r.id, kind, next, MOVE_NOTE);
    if (error) {
      setPick(null);
      toast.error(error.message);
      return;
    }
    toast.success(`${credit ? 'Credit' : 'Handler'} updated for ${r.full_name}.`);
    refresh();
  }
  // An admin can take a customer nobody is handling yet ("Take", the same action as on the Enquiries page).
  async function takeMe() {
    setPick({ from: savedId, id: hub.me });
    try {
      await takeEnquiry(r.id);
    } catch (err) {
      setPick(null);
      toast.error((err as Error).message);
      return;
    }
    toast.success(`You are now handling ${r.full_name}.`);
    refresh();
  }
  return (
    <AssignPicker
      handler={who}
      currentId={id}
      team={team}
      wording={credit ? CREDIT_WORDING : HANDLER_WORDING}
      onAssign={(u) => void assign(u)}
      onTakeMe={!credit && hub.admin && !id ? () => void takeMe() : undefined}
      disabled={blockedUnpaid}
      disabledReason={NEEDS_FULL_PAYMENT}
    />
  );
}

function PaymentChip({ r }: { r: Credit }) {
  if (r.fully_paid)
    return <span className={chipBase + 'bg-success-bg text-success-fg'}>Paid in full</span>;
  if (r.trip_id)
    return <span className={chipBase + 'bg-warning-bg text-warning-fg'}>Payment pending</span>;
  return <span className="text-xs text-dark-muted">No trip</span>;
}

function Commission({ r }: { r: Credit }) {
  const label = r.state === 'Uncredited' ? 'No credit yet' : r.state;
  return (
    <div className="flex flex-col items-start gap-0.5">
      <span className={stateChip(r.state)}>{label}</span>
      {shows(r) && <span className="text-xs font-semibold tabular-nums text-dark">{money(r.amount)}</span>}
    </div>
  );
}

const Row = memo(function Row({
  r,
  index,
  hub,
  team,
  selected,
  onToggle,
  refresh,
}: {
  r: Credit;
  index: number;
  hub: Hub;
  team: TeamMember[];
  selected: boolean;
  onToggle: (id: string) => void;
  refresh: () => void;
}) {
  return (
    <tr className={selected ? 'bg-primary/5' : 'hover:bg-background/50'}>
      <td className="px-3 py-3">
        <input
          type="checkbox"
          checked={selected}
          disabled={isLocked(r)}
          onChange={() => onToggle(r.id)}
          aria-label={`Select ${r.full_name}`}
          className="w-4 h-4 rounded-md border-background-warm accent-primary cursor-pointer disabled:opacity-30 disabled:cursor-default"
        />
      </td>
      <td className="px-3 py-3 text-dark-muted hidden md:table-cell whitespace-nowrap">{index}</td>
      <td className="px-3 py-3 max-w-0">
        <Link
          to={'/admin/enquiries/' + r.id}
          title="Open Full CRM Page"
          className="block min-w-0 group"
        >
          <span className="block truncate font-medium text-dark group-hover:text-primary transition-colors">
            {r.full_name}
            {r.group_size ? (
              <span className="text-xs font-normal text-dark-muted"> · Seat {r.group_seq}/{r.group_size}</span>
            ) : null}
          </span>
          <span className="block truncate text-xs text-dark-muted">
            {r.trip_title} · <span className="font-mono">{r.booking_id || 'Enquiry'}</span>
          </span>
        </Link>
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        <PaymentChip r={r} />
      </td>
      <td className="px-3 py-3">
        <RolePicker r={r} kind="credit" hub={hub} team={team} refresh={refresh} />
      </td>
      <td className="px-3 py-3">
        <RolePicker r={r} kind="handler" hub={hub} team={team} refresh={refresh} />
      </td>
      <td className="px-3 py-3 text-xs text-dark-muted hidden md:table-cell whitespace-nowrap">{r.origin}</td>
      <td className="px-3 py-3">
        <Commission r={r} />
      </td>
    </tr>
  );
});

function MobileCard({
  r,
  hub,
  team,
  refresh,
}: {
  r: Credit;
  hub: Hub;
  team: TeamMember[];
  refresh: () => void;
}) {
  const tag = 'mb-1 text-2xs font-button font-bold text-dark-muted uppercase tracking-wide';
  return (
    <article className="bg-white rounded-lg shadow-card p-3 space-y-2 text-sm">
      <div className="flex items-start justify-between gap-3">
        <Link to={'/admin/enquiries/' + r.id} className="min-w-0 block">
          <span className="block truncate font-display font-bold text-primary">{r.full_name}</span>
          <span className="block truncate text-xs text-dark-muted">
            {r.trip_title} · <span className="font-mono">{r.booking_id || 'Enquiry'}</span>
          </span>
        </Link>
        <PaymentChip r={r} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className={fillPicker}>
          <p className={tag}>Credit to</p>
          <RolePicker r={r} kind="credit" hub={hub} team={team} refresh={refresh} />
        </div>
        <div className={fillPicker}>
          <p className={tag}>Handled by</p>
          <RolePicker r={r} kind="handler" hub={hub} team={team} refresh={refresh} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-dark-muted">
        <span>Source: {r.origin}</span>
        <Commission r={r} />
      </div>
    </article>
  );
}

/** Shown once rows are ticked: pick a person and it applies to every ticked customer. */
function BulkBar({
  ids,
  unpaidIds,
  hub,
  team,
  clear,
  refresh,
}: {
  ids: string[];
  /** Ids of customers who have not paid in full yet: they are skipped when giving credit. */
  unpaidIds: Set<string>;
  hub: Hub;
  team: TeamMember[];
  clear: () => void;
  refresh: () => void;
}) {
  const confirm = useConfirm();
  const toast = useToast();
  const [progress, setProgress] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  async function run(kind: Kind | 'take', userId: string | null) {
    let targets = ids;
    let skippedUnpaid = 0;
    if (kind === 'credit' && userId) {
      targets = ids.filter((i) => !unpaidIds.has(i));
      skippedUnpaid = ids.length - targets.length;
      if (!targets.length) {
        toast.error(NEEDS_FULL_PAYMENT + '. None of the selected customers have paid in full.');
        return;
      }
    }
    const who = kind === 'take' ? 'you' : userId
      ? hub.team.find((t) => t.user_id === userId)?.name ?? 'this person'
      : kind === 'credit'
        ? 'nobody (remove credit)'
        : 'the team queue';
    const ok = await confirm({
      title: kind === 'credit' ? 'Change credit?' : 'Change handler?',
      message: `Set ${kind === 'credit' ? 'credit' : 'handler'} to ${who} for ${targets.length} customers?${kind === 'take' ? ' Customers someone else already handles will be skipped.' : ''}${skippedUnpaid ? ` ${skippedUnpaid} selected customer${skippedUnpaid === 1 ? '' : 's'} not paid in full will be skipped.` : ''}`,
      confirmLabel: `Apply to ${targets.length}`,
      variant: 'default',
    });
    if (!ok) return;
    let done = 0;
    let failed = 0;
    let firstError = '';
    const queue = [...targets];
    setTotal(targets.length);
    setProgress(0);
    await Promise.all(
      Array.from({ length: BULK_PARALLEL }, async () => {
        while (queue.length) {
          const id = queue.shift() as string;
          const { error } =
            kind === 'take'
              ? await supabase.rpc('sales_take', { p_id: id })
              : await rpcAssign(id, kind, userId, BULK_NOTE);
          if (error) {
            failed += 1;
            firstError ||= error.message;
          } else done += 1;
          setProgress(done + failed);
        }
      }),
    );
    setProgress(null);
    if (failed) toast.error(`${done} updated, ${failed} skipped. ${firstError}`);
    else toast.success(`${done} customers updated.`);
    clear();
    refresh();
  }
  return (
    <div className="flex flex-wrap items-center gap-3 bg-white rounded-lg shadow-card px-4 py-3">
      <p className="text-sm font-medium text-dark" aria-live="polite">
        {ids.length} selected
      </p>
      {progress !== null ? (
        <p className="text-sm text-dark-muted">Saving… {progress} of {total}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <AssignPicker
            handler={null}
            currentId={null}
            team={team}
            alwaysShowRemove
            wording={{ ...HANDLER_WORDING, empty: 'Assign handler', heading: 'Assign handler to all' }}
            onAssign={(u) => void run('handler', u)}
            onTakeMe={() => void run('take', null)}
          />
          <AssignPicker
            handler={null}
            currentId={null}
            team={team}
            alwaysShowRemove
            wording={{ ...CREDIT_WORDING, empty: 'Give credit', heading: 'Give credit to all' }}
            onAssign={(u) => void run('credit', u)}
          />
          <button
            type="button"
            onClick={clear}
            className="inline-flex items-center gap-1 text-xs font-button font-semibold px-3 py-2 rounded-md border border-background-warm text-dark-muted hover:bg-background/50 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            <X size={14} aria-hidden="true" /> Clear
          </button>
        </div>
      )}
    </div>
  );
}

export default function ReferralCustomers({
  hub,
  over,
  seller,
  handler,
  setHandler,
  refresh,
}: {
  hub: Hub;
  /** Trips that are over: their customers are left out here (they stay under Earnings and Paid). */
  over: Set<string>;
  /** Top-bar salesperson filter. */
  seller: string;
  /** '' for everyone, 'none' for the team queue, or a salesperson's id. */
  handler: string;
  setHandler: (v: string) => void;
  refresh: () => void;
}) {
  const [pageSize] = useAdminPageSize(PAGE_KEY);
  const { ref: scrollRef, isDragging, handlers: dragHandlers } = useDragScroll<HTMLDivElement>();
  // Remembered for this browser tab, so switching tabs or opening a customer and coming back keeps everything.
  const [ui, setUi] = usePersistedState<UiState>(UI_KEY, DEFAULT_UI);
  const { query, trip, payment, credit, source, sort, page } = ui;
  const put = <K extends keyof UiState>(k: K, v: UiState[K]) => setUi((cur) => ({ ...cur, [k]: v }));
  const setQuery = (v: string) => put('query', v);
  const setTrip = (v: string) => put('trip', v);
  const setPayment = (v: string) => put('payment', v);
  const setCredit = (v: string) => put('credit', v);
  const setSource = (v: string) => put('source', v);
  const setSort = (next: UiState['sort'] | ((cur: UiState['sort']) => UiState['sort'])) =>
    setUi((cur) => ({ ...cur, sort: typeof next === 'function' ? next(cur.sort) : next }));
  const setPage = (v: number) => put('page', v);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openDesk, setOpenDesk] = useState<string | null>(null);
  const handlerKey = handler || 'all';

  // Any change to what is shown goes back to page 1 and clears the ticks (they only ever reflect the screen).
  const scope = [query, trip, payment, credit, source, handlerKey, seller, pageSize].join('|');
  const [prevScope, setPrevScope] = useState(scope);
  if (scope !== prevScope) {
    setPrevScope(scope);
    setPage(1);
    setSelected(new Set());
  }

  const team = useMemo<TeamMember[]>(() => hub.team.filter((t) => t.enabled), [hub.team]);
  const nameOf = useMemo(() => new Map(hub.team.map((t) => [t.user_id, t.name])), [hub.team]);
  const who = (id: string) => (id ? nameOf.get(id) ?? 'Another login' : '');

  const base = useMemo(
    () =>
      hub.rows.filter(
        (r) =>
          !over.has(r.trip_id) &&
          (!seller || r.seller === seller || (r.claimant === seller && r.decision === 'Pending')),
      ),
    [hub.rows, over, seller],
  );

  // Counts shown next to each option in the filter boxes.
  const counts = useMemo(() => {
    const trips = new Map<string, { title: string; n: number }>();
    const sources = new Map<string, number>();
    const handlers = new Map<string, number>();
    let paid = 0;
    let pending = 0;
    let notrip = 0;
    let noCredit = 0;
    let hasCredit = 0;
    let noHandler = 0;
    for (const r of base) {
      const t = trips.get(r.trip_id) ?? { title: r.trip_title || 'No trip', n: 0 };
      t.n += 1;
      trips.set(r.trip_id, t);
      sources.set(r.origin, (sources.get(r.origin) ?? 0) + 1);
      const k = paymentKey(r);
      if (k === 'paid') paid += 1;
      else if (k === 'pending') pending += 1;
      else notrip += 1;
      if (r.state === 'Uncredited') noCredit += 1;
      if (r.seller) hasCredit += 1;
      if (isLive(r)) {
        if (r.handler) handlers.set(r.handler, (handlers.get(r.handler) ?? 0) + 1);
        else noHandler += 1;
      }
    }
    return { trips, sources, handlers, paid, pending, notrip, noCredit, hasCredit, noHandler };
  }, [base]);

  const needle = useDeferredValue(query).trim().toLowerCase();
  const filtered = useMemo(
    () =>
      base.filter(
        (r) =>
          (trip === 'all' || r.trip_id === trip) &&
          (payment === 'all' || paymentKey(r) === payment) &&
          (credit === 'all' || (credit === 'none' ? r.state === 'Uncredited' : !!r.seller)) &&
          (source === 'all' || r.origin === source) &&
          (handlerKey === 'all' ||
            (isLive(r) && (handlerKey === 'none' ? !r.handler : r.handler === handlerKey))) &&
          (!needle ||
            [r.full_name, r.trip_title, r.booking_id, who(r.seller), who(r.handler), r.origin]
              .join(' ')
              .toLowerCase()
              .includes(needle)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, trip, payment, credit, source, handlerKey, needle, nameOf],
  );
  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const val = (r: Credit): string | number =>
      sort.key === 'name'
        ? (r.full_name || '').toLowerCase()
        : sort.key === 'payment'
          ? PAYMENT_RANK[paymentKey(r)]
          : sort.key === 'credit'
            ? who(r.seller).toLowerCase()
            : who(r.handler).toLowerCase();
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, sort, nameOf]);

  const { pageItems, totalPages, safePage, rangeStart, rangeEnd } = paginate(sorted, page, pageSize);
  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const pickable = pageItems.filter((r) => !isLocked(r));
  const allOn = pickable.length > 0 && pickable.every((r) => selected.has(r.id));
  const onSort = (key: SortKey) =>
    setSort((cur) => (cur?.key === key ? { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  const tripOptions: Option[] = [
    { key: 'all', label: 'All trips', count: base.length },
    ...[...counts.trips.entries()]
      .sort((a, b) => a[1].title.localeCompare(b[1].title))
      .map(([key, t]) => ({ key, label: t.title, count: t.n })),
  ];
  const handlerOptions: Option[] = [
    { key: 'all', label: 'Everyone', count: base.length },
    { key: 'none', label: 'Nobody (team queue)', count: counts.noHandler },
    ...hub.team.map((t) => ({ key: t.user_id, label: t.name, count: counts.handlers.get(t.user_id) ?? 0 })),
  ];
  const paymentOptions: Option[] = [
    { key: 'all', label: 'All', count: base.length },
    { key: 'paid', label: 'Paid in full', count: counts.paid },
    { key: 'pending', label: 'Payment pending', count: counts.pending },
    { key: 'notrip', label: 'No trip', count: counts.notrip },
  ];
  const creditOptions: Option[] = [
    { key: 'all', label: 'All', count: base.length },
    { key: 'none', label: 'No credit yet', count: counts.noCredit },
    { key: 'credited', label: 'Has credit', count: counts.hasCredit },
  ];
  const sourceOptions: Option[] = [
    { key: 'all', label: 'All sources', count: base.length },
    ...[...counts.sources.entries()].sort().map(([key, n]) => ({ key, label: key, count: n })),
  ];
  const labelOf = (opts: Option[], key: string) => opts.find((o) => o.key === key)?.label ?? key;

  const activeCount =
    [trip, payment, credit, source, handlerKey].filter((v) => v !== 'all').length + (query.trim() ? 1 : 0);
  const clearAll = () => {
    setQuery('');
    setTrip('all');
    setPayment('all');
    setCredit('all');
    setSource('all');
    setHandler('');
  };
  const flip = (cur: string, key: string, set: (v: string) => void) => set(cur === key ? 'all' : key);

  const exportCsv = () =>
    downloadCsv(
      `referral-customers-${new Date().toISOString().slice(0, 10)}`,
      ['Customer', 'Trip', 'Booking ID', 'Payment', 'Credit to', 'Handled by', 'Source', 'Commission status', 'Commission (INR)'],
      sorted.map((r) => [
        r.full_name,
        r.trip_title,
        r.booking_id || 'Enquiry',
        r.fully_paid ? 'Paid in full' : r.trip_id ? 'Payment pending' : 'No trip',
        who(r.seller) || 'Nobody',
        who(r.handler) || 'Team queue',
        r.origin,
        r.state === 'Uncredited' ? 'No credit yet' : r.state,
        shows(r) ? r.amount : '',
      ]),
    );

  // Filters that live behind the Filters button, and the tags shown for whatever is applied.
  const tags: { key: string; text: string; clear: () => void }[] = [
    ...(trip !== 'all' ? [{ key: 'trip', text: `Trip: ${labelOf(tripOptions, trip)}`, clear: () => setTrip('all') }] : []),
    ...(handlerKey !== 'all' && handlerKey !== 'none' ? [{ key: 'handler', text: `Handler: ${labelOf(handlerOptions, handlerKey)}`, clear: () => setHandler('') }] : []),
    ...(source !== 'all' ? [{ key: 'source', text: `Source: ${labelOf(sourceOptions, source)}`, clear: () => setSource('all') }] : []),
    // Payment and credit are covered by the quick views, except for these values.
    ...(payment === 'notrip' ? [{ key: 'payment', text: 'Payment: No trip', clear: () => setPayment('all') }] : []),
    ...(credit === 'credited' ? [{ key: 'credit', text: 'Credit: Has credit', clear: () => setCredit('all') }] : []),
  ];
  // Badge counts only what the quick views don't already show.
  const dropdownCount = tags.length;
  const filtersOpen = openDesk === 'filters';
  const phone = useIsPhone();
  const filtersButton = (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={filtersOpen}
        onClick={() => setOpenDesk(filtersOpen ? null : 'filters')}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border-2 text-sm font-button font-semibold transition-colors ${
          dropdownCount > 0 ? 'border-primary/40 bg-primary/5 text-primary' : 'border-background-warm text-dark hover:border-primary/40'
        } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
      >
        <SlidersHorizontal size={14} aria-hidden="true" />
        Filters
        {dropdownCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-2xs bg-primary text-white">
            {dropdownCount}
          </span>
        )}
      </button>
      {phone ? (
        <BottomSheet
          open={filtersOpen}
          onClose={() => setOpenDesk(null)}
          title="Filters"
          footer={
            <button type="button" onClick={() => setOpenDesk(null)} className="w-full h-11 rounded-md bg-primary text-white text-sm font-button font-bold hover:bg-primary-dark outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
              Done
            </button>
          }
        >
          <div className="px-2 py-2 space-y-4">
            <label className="block space-y-1">
              <span className="text-xs text-dark-muted">Trip</span>
              <AppSelect className={field + ' w-full'} aria-label="Trip" value={trip} onChange={(e) => setTrip(e.target.value)}>
                {tripOptions.map((o) => <option key={o.key} value={o.key}>{o.label} ({o.count})</option>)}
              </AppSelect>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-dark-muted">Handler</span>
              <AppSelect className={field + ' w-full'} aria-label="Handler" value={handlerKey} onChange={(e) => setHandler(e.target.value === 'all' ? '' : e.target.value)}>
                {handlerOptions.map((o) => <option key={o.key} value={o.key}>{o.label} ({o.count})</option>)}
              </AppSelect>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-dark-muted">Source</span>
              <AppSelect className={field + ' w-full'} aria-label="Source" value={source} onChange={(e) => setSource(e.target.value)}>
                {sourceOptions.map((o) => <option key={o.key} value={o.key}>{o.label} ({o.count})</option>)}
              </AppSelect>
            </label>
          </div>
        </BottomSheet>
      ) : filtersOpen && (
        <div role="dialog" aria-label="Filters" className="absolute right-0 top-full mt-2 z-30 w-72 bg-white rounded-lg shadow-warm-lg border border-background-warm p-3 space-y-3">
          <p className="text-2xs font-button font-bold text-dark-muted uppercase tracking-wide">Filters</p>
          <label className="block space-y-1">
            <span className="text-xs text-dark-muted">Trip</span>
            <AppSelect className={field + ' w-full'} aria-label="Trip" value={trip} onChange={(e) => setTrip(e.target.value)}>
              {tripOptions.map((o) => <option key={o.key} value={o.key}>{o.label} ({o.count})</option>)}
            </AppSelect>
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-dark-muted">Handler</span>
            <AppSelect className={field + ' w-full'} aria-label="Handler" value={handlerKey} onChange={(e) => setHandler(e.target.value === 'all' ? '' : e.target.value)}>
              {handlerOptions.map((o) => <option key={o.key} value={o.key}>{o.label} ({o.count})</option>)}
            </AppSelect>
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-dark-muted">Source</span>
            <AppSelect className={field + ' w-full'} aria-label="Source" value={source} onChange={(e) => setSource(e.target.value)}>
              {sourceOptions.map((o) => <option key={o.key} value={o.key}>{o.label} ({o.count})</option>)}
            </AppSelect>
          </label>
          <div className="flex justify-end pt-1">
            <button type="button" onClick={() => setOpenDesk(null)} className="text-xs font-button font-semibold px-3 py-1.5 rounded-md bg-primary text-white hover:bg-primary-dark min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {openDesk && <div className="fixed inset-0 z-20 hidden sm:block" onClick={() => setOpenDesk(null)} />}

      {selected.size > 0 && (
        <BulkBar
          ids={[...selected]}
          unpaidIds={new Set(base.filter((r) => !r.fully_paid).map((r) => r.id))}
          hub={hub}
          team={team}
          clear={() => setSelected(new Set())}
          refresh={refresh}
        />
      )}

      {/* Desktop / tablet table */}
      <div className="hidden sm:block bg-white rounded-lg shadow-card relative">
        <TableHeaderBar
          title="Customers"
          pageSizeKey={PAGE_KEY}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          total={sorted.length}
          itemLabel="customers"
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder="Search name, trip, booking ID, salesperson..."
          onExport={exportCsv}
          exportLabel="Export CSV"
          exportVariant="primary"
          actions={filtersButton}
        />
        <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 pb-3" role="group" aria-label="Quick views">
          <Chip
            selected={handlerKey === 'none'}
            count={counts.noHandler}
            dim={counts.noHandler === 0}
            title="Open customers nobody is following up yet"
            onClick={() => setHandler(handlerKey === 'none' ? '' : 'none')}
          >
            Needs a handler
          </Chip>
          <Chip
            selected={credit === 'none'}
            count={counts.noCredit}
            dim={counts.noCredit === 0}
            title="Customers with no referral credit"
            onClick={() => flip(credit, 'none', setCredit)}
          >
            No credit yet
          </Chip>
          <Chip
            selected={payment === 'pending'}
            count={counts.pending}
            dim={counts.pending === 0}
            onClick={() => flip(payment, 'pending', setPayment)}
          >
            Payment pending
          </Chip>
          <Chip
            selected={payment === 'paid'}
            count={counts.paid}
            dim={counts.paid === 0}
            onClick={() => flip(payment, 'paid', setPayment)}
          >
            Paid in full
          </Chip>
        </div>
        {(tags.length > 0 || activeCount > 0) && (
          <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 pb-3" aria-label="Applied filters">
            {tags.map((t) => (
              <span key={t.key} className="inline-flex items-center gap-1 rounded-md bg-primary/10 text-primary text-xs font-button font-semibold pl-2 pr-1 py-1">
                {t.text}
                <button type="button" onClick={t.clear} aria-label={`Remove ${t.text}`} className="rounded-md p-0.5 hover:bg-primary/15 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))}
            <button type="button" onClick={clearAll} className="text-xs font-button font-semibold text-dark-muted hover:text-dark underline underline-offset-2 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
              Clear all
            </button>
          </div>
        )}
        <div
          ref={scrollRef}
          {...dragHandlers}
          className={`overflow-x-auto overflow-y-auto scrollbar-hide mx-4 sm:mx-5 mb-4 sm:mb-5 max-h-[620px] rounded-md border border-background-warm ${isDragging ? 'select-none' : ''}`}
        >
          <table className="w-full min-w-[900px] text-sm">
            <thead className="sticky top-0 z-10 bg-background-warm text-dark font-medium">
              <tr>
                <th className="px-3 py-3 text-left w-[3%]">
                  <input
                    type="checkbox"
                    checked={allOn}
                    onChange={() => setSelected(allOn ? new Set() : new Set(pickable.map((r) => r.id)))}
                    aria-label="Select all on this page"
                    className="w-4 h-4 rounded-md border-background-warm accent-primary cursor-pointer"
                  />
                </th>
                <th className="px-3 py-3 text-left hidden md:table-cell w-[4%]">S.No</th>
                <SortableTh label="Customer" sortKey="name" activeKey={sort?.key ?? null} direction={sort?.dir ?? 'asc'} onSort={onSort} className="px-3 py-3 text-left w-[28%]" />
                <SortableTh label="Payment" sortKey="payment" activeKey={sort?.key ?? null} direction={sort?.dir ?? 'asc'} onSort={onSort} className="px-3 py-3 text-left whitespace-nowrap w-[13%]" />
                <SortableTh label="Credit to" sortKey="credit" activeKey={sort?.key ?? null} direction={sort?.dir ?? 'asc'} onSort={onSort} className="px-3 py-3 text-left whitespace-nowrap w-[14%]" />
                <SortableTh label="Handled by" sortKey="handler" activeKey={sort?.key ?? null} direction={sort?.dir ?? 'asc'} onSort={onSort} className="px-3 py-3 text-left whitespace-nowrap w-[14%]" />
                <th className="px-3 py-3 text-left hidden md:table-cell w-[9%]">Source</th>
                <th className="px-3 py-3 text-left w-[13%]">Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background-warm">
              {pageItems.map((r, i) => (
                <Row
                  key={r.id}
                  r={r}
                  index={(safePage - 1) * pageSize + i + 1}
                  hub={hub}
                  team={team}
                  selected={selected.has(r.id)}
                  onToggle={toggle}
                  refresh={refresh}
                />
              ))}
            </tbody>
          </table>
          {!pageItems.length && (
            <p className="px-4 py-10 text-center text-sm text-dark-muted">
              No customers match these filters.
              {activeCount > 0 && (
                <>
                  {' '}
                  <button type="button" onClick={clearAll} className="text-primary font-semibold hover:underline min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
                    Clear filters
                  </button>
                </>
              )}
            </p>
          )}
        </div>
        <TablePagination currentPage={safePage} totalPages={totalPages} onPageChange={setPage} />
      </div>

      {/* Phone: search, simple filters and cards */}
      <div className={'sm:hidden space-y-2 ' + compactFields}>
        <div className="bg-white rounded-lg shadow-card p-3 space-y-2">
          <SearchInput
            value={query}
            onChange={e => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder="Search name, trip, booking ID..."
            aria-label="Search customers"
            flat
          />
          <div className="grid grid-cols-2 gap-2">
            <AppSelect className={field + ' w-full'} aria-label="Trip" value={trip} onChange={(e) => setTrip(e.target.value)}>
              {tripOptions.map((o) => <option key={o.key} value={o.key}>{o.label} ({o.count})</option>)}
            </AppSelect>
            <AppSelect className={field + ' w-full'} aria-label="Handler" value={handlerKey} onChange={(e) => setHandler(e.target.value === 'all' ? '' : e.target.value)}>
              {handlerOptions.map((o) => <option key={o.key} value={o.key}>Handler: {o.label} ({o.count})</option>)}
            </AppSelect>
            <AppSelect className={field + ' w-full'} aria-label="Payment" value={payment} onChange={(e) => setPayment(e.target.value)}>
              {paymentOptions.map((o) => <option key={o.key} value={o.key}>Payment: {o.label} ({o.count})</option>)}
            </AppSelect>
            <AppSelect className={field + ' w-full'} aria-label="Credit" value={credit} onChange={(e) => setCredit(e.target.value)}>
              {creditOptions.map((o) => <option key={o.key} value={o.key}>Credit: {o.label} ({o.count})</option>)}
            </AppSelect>
          </div>
          {activeCount > 0 && (
            <button type="button" onClick={clearAll} className="text-xs font-button font-semibold text-primary min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
              Clear filters ({activeCount})
            </button>
          )}
        </div>
        {pageItems.map((r) => (
          <MobileCard key={r.id} r={r} hub={hub} team={team} refresh={refresh} />
        ))}
        {!pageItems.length && (
          <p className="bg-white rounded-lg shadow-card p-4 text-sm text-dark-muted">No customers match these filters.</p>
        )}
        <MobilePaginationFooter
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          total={sorted.length}
          itemLabel="customers"
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
