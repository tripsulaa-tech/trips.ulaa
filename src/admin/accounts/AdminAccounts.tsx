import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle, MagnifyingGlass, PaperPlaneTilt, Trash, UserCircle, UserPlus, UsersThree, WarningCircle } from '@phosphor-icons/react';
import AdminLayout from '../AdminLayout';
import { markAccountsSeen } from '../useNavBadges';
import SendTripsModal from './SendTripsModal';
import { KpiCards, KpiCarousel } from '../../components/ui/KpiCards';
import LoadErrorState from '../../components/ui/LoadErrorState';
import { useToast } from '../../components/ui/useToast';
import { useConfirm } from '../../components/ui/useConfirm';
import { deleteCustomerAccount, fetchCustomerAccounts, type CustomerAccount } from '../../services/api/adminAccounts';
import { formatDate, formatPrice } from '../../utils/utils-index';

type Filter = 'all' | 'new' | 'nobooking' | 'booked';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'Joined this week' },
  { id: 'nobooking', label: 'No booking yet' },
  { id: 'booked', label: 'Has bookings' },
];
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function ago(iso: string | null): string {
  if (!iso) return 'Never';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return formatDate(iso, { month: 'short' });
}

const providerLabel = (p: string) => (p === 'google' ? 'Google' : p === 'email' ? 'Email code' : p);

function Status({ a }: { a: CustomerAccount }) {
  if (a.booking_count > 0) return <span className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-bg px-2.5 py-0.5 text-xs font-semibold text-success-fg"><CheckCircle size={13} aria-hidden="true" /> {a.booking_count} booking{a.booking_count === 1 ? '' : 's'}</span>;
  if (a.enquiry_count > 0 || a.waitlist_count > 0) return <span className="inline-block rounded-full border border-info-border bg-info-bg px-2.5 py-0.5 text-xs font-semibold text-info-fg">{a.enquiry_count > 0 ? 'Enquired' : 'On waitlist'}, not booked</span>;
  return <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-bg px-2.5 py-0.5 text-xs font-semibold text-warning-fg"><WarningCircle size={13} aria-hidden="true" /> No booking found</span>;
}

/** The name they gave on their booking, else the one on their Google account. */
const displayName = (a: CustomerAccount) => a.booking_name || a.full_name || 'No name';

/** Which trips this account has booked, so staff can see who they are at a glance. */
function Trips({ a }: { a: CustomerAccount }) {
  const trips = a.trips ?? [];
  if (trips.length === 0) return null;
  return (
    <ul className="mt-2 space-y-0.5 text-xs text-dark-muted">
      {trips.slice(0, 3).map((t, i) => <li key={`${t.booking_id}-${i}`} className="break-words">{t.trip_title ?? 'Trip'}{t.booking_id ? ` · ${t.booking_id}` : ''}</li>)}
      {trips.length > 3 && <li>+{trips.length - 3} more</li>}
    </ul>
  );
}

/** Customers who signed in on the website: who they are, when they joined, and whether their email matches any booking. */
export default function AdminAccounts() {
  const toast = useToast();
  const confirm = useConfirm();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [rows, setRows] = useState<CustomerAccount[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  // Who the "send upcoming trips" window is open for.
  const [sendTo, setSendTo] = useState<CustomerAccount | null>(null);

  const load = useCallback(() => {
    fetchCustomerAccounts().then((list) => { setFailed(false); setRows(list); }).catch(() => { setFailed(true); toast.error("Couldn't load customer accounts."); });
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (rows) markAccountsSeen(rows); }, [rows]);

  const remove = async (a: CustomerAccount) => {
    const ok = await confirm({
      title: 'Delete account?',
      message: `Delete the login for ${a.email}? Their profile and change requests are removed. Bookings and payments are kept.`,
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    setDeleting(a.user_id);
    try {
      await deleteCustomerAccount(a.user_id);
      setRows((list) => list?.filter((r) => r.user_id !== a.user_id) ?? null);
      toast.success('Account deleted.');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setDeleting(null);
    }
  };

  // Fixed when the page opens, so rendering stays predictable.
  const [cutoff] = useState(() => Date.now() - WEEK_MS);

  const stats = useMemo(() => {
    const all = rows ?? [];
    return {
      total: all.length,
      week: all.filter((r) => new Date(r.created_at).getTime() >= cutoff).length,
      nobooking: all.filter((r) => r.booking_count === 0).length,
      booked: all.filter((r) => r.booking_count > 0).length,
    };
  }, [rows, cutoff]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      if (filter === 'new' && new Date(r.created_at).getTime() < cutoff) return false;
      if (filter === 'nobooking' && r.booking_count > 0) return false;
      if (filter === 'booked' && r.booking_count === 0) return false;
      return !needle || r.email.toLowerCase().includes(needle) || displayName(r).toLowerCase().includes(needle) || (r.full_name ?? '').toLowerCase().includes(needle) || (r.trips ?? []).some((t) => (t.trip_title ?? '').toLowerCase().includes(needle) || (t.booking_id ?? '').toLowerCase().includes(needle));
    });
  }, [rows, q, filter, cutoff]);

  const cards = [
    { label: 'Accounts', value: stats.total, icon: UsersThree },
    { label: 'Joined this week', value: stats.week, icon: UserPlus, onClick: () => setFilter('new'), selected: filter === 'new' },
    { label: 'No booking found', value: stats.nobooking, icon: WarningCircle, hint: 'Follow up or wrong email', onClick: () => setFilter('nobooking'), selected: filter === 'nobooking', hot: stats.nobooking > 0 },
    { label: 'With bookings', value: stats.booked, icon: CheckCircle, onClick: () => setFilter('booked'), selected: filter === 'booked' },
  ];

  return (
    <AdminLayout title="Accounts" subtitle="Customers who signed in on the website. Bookings are matched by email, so someone who signed in with a different email than they booked with shows as 'No booking found'." scrollRestorationReady={rows !== null || failed}>
      <div className="space-y-4 sm:space-y-6">
        <KpiCards cards={cards} columns={4} />
        <KpiCarousel cards={cards} grid />

        {failed ? <LoadErrorState what="customer accounts" onRetry={() => { setFailed(false); load(); }} /> : (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="relative block flex-1">
                <span className="sr-only">Search accounts</span>
                <MagnifyingGlass size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dark-muted" aria-hidden="true" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or trip" className="w-full rounded-lg border-2 border-background-warm bg-white py-2.5 pl-10 pr-3 text-sm text-dark outline-none focus:border-primary" />
              </label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter accounts">
                {FILTERS.map((f) => (
                  <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className={`rounded-md border-2 px-3 py-1.5 text-xs font-button font-semibold transition-colors ${filter === f.id ? 'border-primary bg-primary text-white' : 'border-background-warm text-dark-muted hover:border-primary/30'} outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-h-[44px] sm:min-h-[36px]`}>{f.label}</button>
                ))}
              </div>
            </div>

            {rows === null ? <p className="py-10 text-center text-sm text-dark-muted" role="status">Loading accounts…</p>
              : shown.length === 0 ? <p className="rounded-lg bg-white p-8 text-center text-sm text-dark-muted shadow-card">{rows.length === 0 ? 'No one has signed in yet.' : 'No accounts match.'}</p>
              : (
                <>
                  {/* Phones: one card each */}
                  <ul className="space-y-3 md:hidden">
                    {shown.map((a) => (
                      <li key={a.user_id} className="rounded-lg bg-white p-4 shadow-card">
                        <div className="flex items-start gap-3">
                          <UserCircle size={36} weight="duotone" className="shrink-0 text-primary" aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <p className="break-words font-semibold text-dark">{displayName(a)}</p>
                            <p className="break-all text-xs text-dark-muted">{a.email}</p>
                          </div>
                        </div>
                        <div className="mt-3"><Status a={a} /></div>
                        <Trips a={a} />
                        <button type="button" onClick={() => setSendTo(a)} className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border-2 border-primary text-sm font-button font-semibold text-primary hover:bg-primary/5 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 sm:min-h-[36px]"><PaperPlaneTilt size={16} aria-hidden="true" /> Send upcoming trips</button>
                        <button type="button" onClick={() => void remove(a)} disabled={deleting !== null} className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border-2 border-background-warm text-sm font-button font-semibold text-dark-muted hover:border-primary/30 disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 sm:min-h-[36px]"><Trash size={16} aria-hidden="true" /> Delete account</button>
                        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                          <div><dt className="text-dark-muted">Joined</dt><dd className="font-medium text-dark">{formatDate(a.created_at, { month: 'short' })}</dd></div>
                          <div><dt className="text-dark-muted">Last sign-in</dt><dd className="font-medium text-dark">{ago(a.last_sign_in_at)}</dd></div>
                          <div><dt className="text-dark-muted">Signed in with</dt><dd className="font-medium text-dark">{providerLabel(a.provider)}</dd></div>
                          <div><dt className="text-dark-muted">Paid so far</dt><dd className="font-medium text-dark">{a.booking_count > 0 ? formatPrice(a.amount_paid) : '-'}</dd></div>
                        </dl>
                      </li>
                    ))}
                  </ul>

                  {/* Desktop: table */}
                  <div className="hidden overflow-x-auto rounded-lg bg-white shadow-card md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-background-warm/50 text-xs uppercase tracking-wide text-dark-muted">
                        <tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Last sign-in</th><th className="px-4 py-3">Via</th><th className="px-4 py-3 text-right">Paid so far</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
                      </thead>
                      <tbody className="divide-y divide-background-warm">
                        {shown.map((a) => (
                          <tr key={a.user_id}>
                            <td className="px-4 py-3"><p className="font-semibold text-dark">{displayName(a)}</p><p className="text-xs text-dark-muted">{a.email}</p></td>
                            <td className="px-4 py-3"><Status a={a} /><Trips a={a} /></td>
                            <td className="whitespace-nowrap px-4 py-3 text-dark">{formatDate(a.created_at, { month: 'short' })}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-dark">{ago(a.last_sign_in_at)}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-dark">{providerLabel(a.provider)}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-dark">{a.booking_count > 0 ? formatPrice(a.amount_paid) : '-'}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right"><button type="button" onClick={() => setSendTo(a)} className="inline-flex items-center gap-1.5 rounded-md border-2 border-primary px-3 py-1.5 text-xs font-button font-semibold text-primary hover:bg-primary/5 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-h-[44px] sm:min-h-[36px]"><PaperPlaneTilt size={14} aria-hidden="true" /> Send trips</button><button type="button" onClick={() => void remove(a)} disabled={deleting !== null} title="Delete account" aria-label={`Delete account ${a.email}`} className="ml-2 inline-flex items-center rounded-md border-2 border-background-warm p-1.5 align-middle text-dark-muted hover:border-primary/30 hover:text-primary disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"><Trash size={16} aria-hidden="true" /></button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-dark-muted">Showing {shown.length} of {rows.length}.</p>
                </>
              )}
          </>
        )}
      </div>
      <SendTripsModal account={sendTo} onClose={() => setSendTo(null)} />
    </AdminLayout>
  );
}
