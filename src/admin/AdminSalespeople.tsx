import ListSkeleton from '../components/ui/ListSkeleton';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { pillBtn, pillGroupInset } from '../components/ui/pillTabs';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle, ClockCounterClockwise, MagnifyingGlass, PencilSimple, Plus, Prohibit, Trash,
} from '@phosphor-icons/react';
import AdminLayout from './AdminLayout';
import SalespersonActivityModal from './SalespersonActivityModal';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ActionsMenu from '../components/ui/ActionsMenu';
import LoadErrorState from '../components/ui/LoadErrorState';
import { useToast } from '../components/ui/useToast';
import { useConfirm } from '../components/ui/useConfirm';
import { FORM_INPUT_CLASS as inputClass } from '../constants/formStyles';
import { supabase } from '../services/supabase';
import { isValidAadhaar } from '../utils/aadhaar';
import { formatDate, formatTime, getInitials } from '../utils/utils-index';

interface Salesperson {
  id: string;
  user_id: string;
  name: string;
  email: string;
  active: boolean;
  phone: string | null;
  address: string | null;
  aadhaar_last4: string | null;
  onboarded_at: string | null;
  referral_code: string | null;
}

async function manage(fn: string, args: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
}

async function fetchSalespeople(): Promise<Salesperson[]> {
  const { data, error } = await supabase.from('salespeople').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data as Salesperson[];
}

interface UnaddedLogin {
  email: string;
  created_at?: string | null;
  last_sign_in_at?: string | null;
}

const dateTime = (iso: string | null | undefined, empty: string) =>
  (iso ? `${formatDate(iso, { month: 'short' })}, ${formatTime(iso)}` : empty);

async function fetchUnadded(): Promise<UnaddedLogin[]> {
  const { data, error } = await supabase.rpc('admin_list_unadded_logins');
  if (error) throw error;
  // Newest first. The dates arrive once add_delete_customer_account.sql has been run.
  return (data as UnaddedLogin[]).sort((a, b) => (b.created_at ? Date.parse(b.created_at) : 0) - (a.created_at ? Date.parse(a.created_at) : 0));
}

const PAGE = 20;
const FILTERS = ['All', 'Active', 'Setup pending', 'Disabled'] as const;

const statusOf = (p: Salesperson) => (!p.active ? 'Disabled' : p.onboarded_at ? 'Active' : 'Setup pending');

const STATUS_STYLE = {
  Active: { dot: 'bg-success-fg', pill: 'bg-success-bg text-success-fg' },
  'Setup pending': { dot: 'bg-warning-bg0', pill: 'bg-warning-bg text-warning-fg' },
  Disabled: { dot: 'bg-neutral-400', pill: 'bg-neutral-200 text-neutral-700' },
};

const COLUMNS = 'xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_11rem_12.5rem] xl:items-center xl:gap-4';

interface Workload {
  user_id: string;
  trip_id: string;
  trip_title: string | null;
  handled_open: number;
  handled_total: number;
  referred: number;
}

// Trips each salesperson is working on: enquiries they handle and bookings credited to their referral code.
async function fetchWorkload(): Promise<Record<string, Workload[]>> {
  const { data, error } = await supabase.rpc('admin_salesperson_workload');
  // Before add_admin_take_and_sales_workload.sql has been run, the list still works.
  if (error) return {};
  const byPerson: Record<string, Workload[]> = {};
  for (const r of data as Workload[]) (byPerson[r.user_id] ??= []).push(r);
  return byPerson;
}

const ICON_BUTTON = 'min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-9 px-2 inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-button font-semibold text-primary hover:bg-background-warm active:bg-background-warm disabled:opacity-50 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1';

async function fetchLastActive(): Promise<Record<string, string>> {
  const { data, error } = await supabase.rpc('admin_salesperson_last_active');
  // Before add_salesperson_history.sql has been run, the list still works.
  if (error) return {};
  const rows = data as { user_id: string; last_active: string | null }[];
  return Object.fromEntries(rows.flatMap(r => (r.last_active ? [[r.user_id, r.last_active]] : [])));
}

export default function AdminSalespeople() {
  const toast = useToast();
  const confirm = useConfirm();
  const [people, setPeople] = useState<Salesperson[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [unadded, setUnadded] = useState<UnaddedLogin[]>([]);
  const [loginLimit, setLoginLimit] = useState(PAGE);
  const [viewing, setViewing] = useState<Salesperson | null>(null);
  const [lastActive, setLastActive] = useState<Record<string, string>>({});
  const [workload, setWorkload] = useState<Record<string, Workload[]>>({});
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<{ id: string; name: string; phone: string; address: string; aadhaar: string; last4: string | null; code: string; origCode: string } | null>(null);

  const fetchAll = () =>
    Promise.all([fetchSalespeople(), fetchUnadded(), fetchLastActive(), fetchWorkload()])
      .then(([rows, logins, seen, work]) => { setPeople(rows); setUnadded(logins); setLastActive(seen); setWorkload(work); setLoadError(false); });

  const load = () =>
    fetchAll()
      .catch(err => { console.error(err); setLoadError(true); })
      .finally(() => setLoading(false));

  useEffect(() => {
    void load();
  }, []);

  // Live: a salesperson being added, switched off, finishing setup or taking a lead,
  // and every enquiry they work, show here at once. This also picks up logins created
  // in the Supabase tab as soon as the admin returns (focus / visible).
  useLiveRefresh(['salespeople', 'salesperson_events', 'enquiries', 'referrals'], fetchAll, { enabled: !loading && !loadError });

  const saveEdit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editing || busy) return;
    const { id, name: p_name, phone: p_phone, address: p_address } = editing;
    const aadhaar = editing.aadhaar.replace(/\s/g, '');
    if (aadhaar && !isValidAadhaar(aadhaar)) return toast.error("That Aadhaar number isn't valid. Please check all 12 digits.");
    const p_aadhaar_last4 = aadhaar ? aadhaar.slice(-4) : null;
    const code = editing.code.trim().toUpperCase();
    if (code !== editing.origCode) {
      if (!/^[A-Z0-9][A-Z0-9-]{2,23}$/.test(code)) return toast.error('Referral code: use 3 to 24 letters, numbers or hyphens, like ULAA-KAB.');
      if (!(await run('admin_set_referral_code', { p_id: id, p_code: code }, ''))) return;
    }
    if (await run('admin_update_salesperson', { p_id: id, p_name, p_phone, p_address, p_aadhaar_last4 }, 'Saved.')) setEditing(null);
  };

  const run = async (fn: string, args: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      await manage(fn, args);
      if (done) toast.success(done);
      return true;
    } catch (err) {
      toast.error((err as Error).message);
      return false;
    } finally {
      setBusy(false);
      void load();
    }
  };

  const add = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (await run('admin_add_salesperson', { p_name: name, p_email: email }, 'Salesperson added.')) {
      setAdding(false);
      setName('');
      setEmail('');
    }
  };

  const toggle = async (p: Salesperson) => {
    if (p.active && !(await confirm({ message: `Disable ${p.name}? They lose access immediately.`, confirmLabel: 'Disable' }))) return;
    await run('admin_set_salesperson_active', { p_id: p.id, p_active: !p.active }, p.active ? 'Access disabled.' : 'Access restored.');
  };

  const remove = async (p: Salesperson) => {
    if (!(await confirm({ message: `Remove ${p.name}? Their login is deleted from Supabase, along with their details.`, confirmLabel: 'Remove' }))) return;
    await run('admin_remove_salesperson', { p_id: p.id }, 'Salesperson removed.');
  };

  const needle = query.trim().toLowerCase();
  const matches = people
    .filter(p => (filter === 'All' || statusOf(p) === filter)
      && [p.name, p.email, p.phone ?? ''].some(v => v.toLowerCase().includes(needle)))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <AdminLayout title="Salespeople" subtitle="Only the people listed here can sign in as sales.">
      {loading ? (
        <ListSkeleton rows={2} />
      ) : loadError ? (
        <LoadErrorState what="the salespeople" onRetry={() => { setLoading(true); void load(); }} />
      ) : (
        <div className="bg-white rounded-lg shadow-card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 p-3 border-b border-background-warm">
            <div className="relative flex-1 min-w-[14rem]">
              <MagnifyingGlass size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-muted pointer-events-none" />
              <input type="search" value={query} aria-label="Search salespeople" placeholder="Search name, email or phone"
                onChange={e => { setQuery(e.target.value); setLimit(PAGE); }} className={`${inputClass} pl-9`} />
            </div>
            <div className={pillGroupInset + ' overflow-x-auto scrollbar-hide'}>
              {FILTERS.map(f => (
                <button key={f} type="button" aria-pressed={filter === f}
                  onClick={() => { setFilter(f); setLimit(PAGE); }}
                  className={pillBtn(filter === f)}>
                  {f} <span className="tabular-nums opacity-70">{f === 'All' ? people.length : people.filter(p => statusOf(p) === f).length}</span>
                </button>
              ))}
            </div>
            <Button variant="primary" size="sm" className="ml-auto" onClick={() => setAdding(true)}>
              <Plus size={16} weight="bold" aria-hidden="true" /> Add salesperson
            </Button>
          </div>

          {matches.length === 0 ? (
            <p className="text-dark-muted text-sm text-center px-4 py-10">
              {people.length === 0 ? 'No salespeople yet. Add one to give them sales access.' : 'No one matches. Try another search or filter.'}
            </p>
          ) : (
            <>
              <div aria-hidden="true" className={`hidden ${COLUMNS} px-4 py-2 bg-background-warm/50 text-xs font-medium text-dark-muted`}>
                <span>Salesperson</span>
                <span>Contact</span>
                <span>Last active</span>
                <span className="text-right">Actions</span>
              </div>
              <ul className="divide-y divide-background-warm">
                {matches.slice(0, limit).map(p => {
                  const status = statusOf(p);
                  const seen = lastActive[p.user_id];
                  const trips = workload[p.user_id] ?? [];
                  return (
                    <li key={p.id} className={`${COLUMNS} flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 hover:bg-background/60 transition-colors`}>
                      <div className="flex flex-1 items-center gap-3 min-w-0">
                        <span aria-hidden="true" className="relative shrink-0 w-10 h-10 rounded-full bg-background-warm text-primary font-semibold text-sm flex items-center justify-center">
                          {getInitials(p.name)}
                          <span className={`absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full border-2 border-white ${STATUS_STYLE[status].dot}`} />
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-dark truncate">{p.name}</p>
                          <span className={`inline-block rounded-full px-2 text-xs font-medium ${STATUS_STYLE[status].pill}`}>{status}</span>
                          {p.referral_code && <span className="ml-1.5 inline-block rounded-md bg-background-warm px-1.5 text-2xs font-mono font-semibold text-dark-muted" title="Referral code">{p.referral_code}</span>}
                        </div>
                      </div>

                      <div className="order-last xl:order-none w-full xl:w-auto pl-[3.25rem] xl:pl-0 min-w-0 text-sm">
                        <p className="text-dark truncate" title={p.email}>{p.email}</p>
                        {p.phone && <p className="text-dark-muted tabular-nums">{p.phone}</p>}
                      </div>

                      <p className="order-last xl:order-none w-full xl:w-auto pl-[3.25rem] xl:pl-0 text-xs text-dark-muted">
                        <span className="xl:hidden">{seen ? 'Last active ' : ''}</span>
                        {seen ? `${formatDate(seen, { month: 'short' })}, ${formatTime(seen)}` : 'No activity yet'}
                      </p>

                      <div className="flex items-center justify-end gap-1 shrink-0">
                        <button type="button" className={ICON_BUTTON} title="Activity" aria-label={`Activity of ${p.name}`} onClick={() => setViewing(p)}>
                          <ClockCounterClockwise size={18} aria-hidden="true" />
                          <span className="hidden xl:inline">Activity</span>
                        </button>
                        <button type="button" className={ICON_BUTTON} title="Edit" aria-label={`Edit ${p.name}`} disabled={busy}
                          onClick={() => setEditing({ id: p.id, name: p.name, phone: p.phone ?? '', address: p.address ?? '', aadhaar: '', last4: p.aadhaar_last4, code: p.referral_code ?? '', origCode: p.referral_code ?? '' })}>
                          <PencilSimple size={18} aria-hidden="true" />
                        </button>
                        <ActionsMenu variant="plain" disabled={busy} label={`More actions for ${p.name}`} items={[
                          { label: p.active ? 'Disable access' : 'Enable access', icon: p.active ? Prohibit : CheckCircle, onClick: () => void toggle(p) },
                          { label: 'Remove', icon: Trash, danger: true, onClick: () => void remove(p) },
                        ]} />
                      </div>

                      <div className="order-last w-full xl:col-span-4 pl-[3.25rem] text-xs">
                        {trips.length === 0 ? (
                          <p className="text-dark-muted">Not working on any trip yet.</p>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-dark-muted">Working on</span>
                            {trips.map(t => (
                              <Link key={t.trip_id} to={`/admin/enquiries?trip=${t.trip_id}`}
                                title={`${t.handled_open} open and ${t.handled_total} handled in total, ${t.referred} referred`}
                                className="inline-flex items-center gap-1 rounded-md bg-background-warm px-2 py-0.5 font-button font-semibold text-dark hover:bg-primary/10">
                                <span className="truncate max-w-[14rem]">{t.trip_title ?? 'Trip'}</span>
                                <span className="tabular-nums text-primary">{t.handled_open} open</span>
                                {t.referred > 0 && <span className="tabular-nums text-success-fg">· {t.referred} referred</span>}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {matches.length > limit && (
            <div className="p-3 text-center border-t border-background-warm">
              <Button variant="outline" size="sm" onClick={() => setLimit(n => n + PAGE)}>Show more</Button>
            </div>
          )}
        </div>
      )}

      {!loading && !loadError && unadded.length > 0 && (
        <section className="mt-4 bg-white rounded-lg shadow-card overflow-hidden">
          <h2 className="text-sm font-medium text-dark px-4 py-2.5 bg-background-warm/50">Logins in Supabase without access</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-dark-muted border-b border-background-warm">
                <tr>
                  <th className="px-4 py-2 font-medium">Email</th>
                  <th className="px-4 py-2 font-medium">Created</th>
                  <th className="px-4 py-2 font-medium">Last sign-in</th>
                  <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-warm">
                {unadded.slice(0, loginLimit).map(login => (
                  <tr key={login.email}>
                    <td className="px-4 py-2 text-dark">{login.email}</td>
                    <td className="px-4 py-2 whitespace-nowrap text-dark-muted tabular-nums">{dateTime(login.created_at, '-')}</td>
                    <td className="px-4 py-2 whitespace-nowrap text-dark-muted tabular-nums">{dateTime(login.last_sign_in_at, login.created_at ? 'Never' : '-')}</td>
                    <td className="px-4 py-2 whitespace-nowrap text-right">
                      <Button variant="outline" size="sm" disabled={busy}
                        onClick={() => { setEmail(login.email); setName(''); setAdding(true); }}>
                        Give sales access
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {unadded.length > loginLimit && (
            <div className="p-3 text-center border-t border-background-warm">
              <Button variant="outline" size="sm" onClick={() => setLoginLimit(n => n + PAGE)}>Show more</Button>
            </div>
          )}
        </section>
      )}

      {viewing && <SalespersonActivityModal key={viewing.id} person={viewing} onClose={() => setViewing(null)} />}

      <Modal
        isOpen={editing !== null}
        onClose={() => { if (!busy) setEditing(null); }}
        title="Edit salesperson"
        size="sm"
        footer={
          <div className="flex justify-end gap-2 max-sm:[&>button]:flex-1">
            <Button variant="outline" size="md" onClick={() => setEditing(null)} disabled={busy}>Cancel</Button>
            <Button variant="primary" size="md" onClick={() => void saveEdit()} loading={busy}>Save</Button>
          </div>
        }
      >
        {editing && (
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <label htmlFor="se-name" className="block text-sm font-medium text-dark mb-1">Name</label>
              <input id="se-name" value={editing.name} maxLength={100} className={inputClass}
                onChange={e => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div>
              <label htmlFor="se-code" className="block text-sm font-medium text-dark mb-1">Referral code</label>
              <input id="se-code" value={editing.code} maxLength={24} autoComplete="off" className={`${inputClass} font-mono uppercase`}
                onChange={e => setEditing({ ...editing, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })} />
              <p className="text-xs text-dark-muted mt-1">
                Easy to remember, e.g.{' '}
                <button type="button" className="font-mono font-semibold text-primary hover:underline outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center min-h-[44px] sm:min-h-[36px] rounded-md"
                  onClick={() => setEditing({ ...editing, code: `ULAA-${(editing.name.trim().split(/\s+/)[0] || 'SALES').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)}` })}>
                  ULAA-{(editing.name.trim().split(/\s+/)[0] || 'SALES').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)}
                </button>
                . Changing it stops the old code from working for new enquiries.
              </p>
            </div>
            <div>
              <label htmlFor="se-phone" className="block text-sm font-medium text-dark mb-1">Mobile number</label>
              <input id="se-phone" type="tel" value={editing.phone} className={inputClass}
                onChange={e => setEditing({ ...editing, phone: e.target.value })} />
            </div>
            <div>
              <label htmlFor="se-address" className="block text-sm font-medium text-dark mb-1">Address</label>
              <textarea id="se-address" rows={3} maxLength={500} value={editing.address} className={inputClass}
                onChange={e => setEditing({ ...editing, address: e.target.value })} />
            </div>
            <div>
              <label htmlFor="se-aadhaar" className="block text-sm font-medium text-dark mb-1">Aadhaar number</label>
              <input id="se-aadhaar" inputMode="numeric" autoComplete="off" maxLength={14} value={editing.aadhaar} className={inputClass}
                onChange={e => setEditing({ ...editing, aadhaar: e.target.value })} />
              <p className="text-xs text-dark-muted mt-1">
                {editing.last4 ? `Saved: XXXX XXXX ${editing.last4}. Leave blank to keep it.` : 'Only the last 4 digits are saved.'}
              </p>
            </div>
            <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
          </form>
        )}
      </Modal>

      <Modal
        isOpen={adding}
        onClose={() => { if (!busy) setAdding(false); }}
        title="Add salesperson"
        size="sm"
        footer={
          <div className="flex justify-end gap-2 max-sm:[&>button]:flex-1">
            <Button variant="outline" size="md" onClick={() => setAdding(false)} disabled={busy}>Cancel</Button>
            <Button variant="primary" size="md" onClick={() => void add()} loading={busy}>Add</Button>
          </div>
        }
      >
        <form onSubmit={add} className="space-y-4">
          <p className="text-sm text-dark-muted">
            First create their login in Supabase (Authentication, Users, Create new user), then enter the same email here.
          </p>
          <div>
            <label htmlFor="sp-name" className="block text-sm font-medium text-dark mb-1">Name</label>
            <input id="sp-name" value={name} onChange={e => setName(e.target.value)} className={inputClass} maxLength={100} />
          </div>
          <div>
            <label htmlFor="sp-email" className="block text-sm font-medium text-dark mb-1">Email</label>
            <input id="sp-email" type="email" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
          </div>
          <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
        </form>
      </Modal>
    </AdminLayout>
  );
}
