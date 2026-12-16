import { useEffect, useState } from 'react';
import AdminLayout from './AdminLayout';
import SalespersonActivityModal from './SalespersonActivityModal';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import LoadErrorState from '../components/ui/LoadErrorState';
import { useToast } from '../components/ui/useToast';
import { useConfirm } from '../components/ui/useConfirm';
import { FORM_INPUT_CLASS as inputClass } from '../constants/formStyles';
import { supabase } from '../services/supabase';
import { isValidAadhaar } from '../utils/aadhaar';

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

async function fetchUnadded(): Promise<string[]> {
  const { data, error } = await supabase.rpc('admin_list_unadded_logins');
  if (error) throw error;
  return (data as { email: string }[]).map(r => r.email);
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
  const [unadded, setUnadded] = useState<string[]>([]);
  const [viewing, setViewing] = useState<Salesperson | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string; phone: string; address: string; aadhaar: string; last4: string | null } | null>(null);

  const load = () =>
    Promise.all([fetchSalespeople(), fetchUnadded()])
      .then(([rows, logins]) => { setPeople(rows); setUnadded(logins); setLoadError(false); })
      .catch(err => { console.error(err); setLoadError(true); })
      .finally(() => setLoading(false));

  useEffect(() => {
    void load();
    // Pick up logins created in the Supabase tab as soon as the admin returns.
    const refresh = () => { void load(); };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  const saveEdit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editing || busy) return;
    const { id, name: p_name, phone: p_phone, address: p_address } = editing;
    const aadhaar = editing.aadhaar.replace(/\s/g, '');
    if (aadhaar && !isValidAadhaar(aadhaar)) return toast.error("That Aadhaar number isn't valid. Please check all 12 digits.");
    const p_aadhaar_last4 = aadhaar ? aadhaar.slice(-4) : null;
    if (await run('admin_update_salesperson', { p_id: id, p_name, p_phone, p_address, p_aadhaar_last4 }, 'Saved.')) setEditing(null);
  };

  const run = async (fn: string, args: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      await manage(fn, args);
      toast.success(done);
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

  return (
    <AdminLayout title="Salespeople" subtitle="Only the people listed here can sign in as sales.">
      <div className="flex justify-end mb-4">
        <Button variant="primary" size="md" onClick={() => setAdding(true)}>Add salesperson</Button>
      </div>

      {loading ? (
        <p className="text-dark-muted text-sm">Loading…</p>
      ) : loadError ? (
        <LoadErrorState what="the salespeople" onRetry={() => { setLoading(true); void load(); }} />
      ) : people.length === 0 ? (
        <p className="text-dark-muted text-sm">No salespeople yet.</p>
      ) : (
        <ul className="space-y-3">
          {people.map(p => (
            <li key={p.id} className="bg-white rounded-lg shadow-warm-lg p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-dark">{p.name}</p>
                  <p className="text-sm text-dark-muted break-all">{p.email}</p>
                </div>
                <span className="text-xs font-medium text-dark-muted">
                  {!p.active ? 'Disabled' : p.onboarded_at ? 'Active' : 'Setup pending'}
                </span>
              </div>
              {(p.phone || p.address || p.aadhaar_last4) && (
                <p className="text-sm text-dark-muted break-words">
                  {[p.phone, p.address, p.aadhaar_last4 && `Aadhaar XXXX XXXX ${p.aadhaar_last4}`].filter(Boolean).join(' · ')}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setViewing(p)}>Activity</Button>
                <Button variant="outline" size="sm" disabled={busy}
                  onClick={() => setEditing({ id: p.id, name: p.name, phone: p.phone ?? '', address: p.address ?? '', aadhaar: '', last4: p.aadhaar_last4 })}>
                  Edit
                </Button>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => void toggle(p)}>
                  {p.active ? 'Disable' : 'Enable'}
                </Button>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => void remove(p)}>Remove</Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!loading && !loadError && unadded.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-medium text-dark-muted mb-2">Logins in Supabase without access</h2>
          <ul className="space-y-2">
            {unadded.map(login => (
              <li key={login} className="bg-white rounded-lg shadow-warm-lg p-4 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-dark break-all">{login}</span>
                <Button variant="outline" size="sm" disabled={busy}
                  onClick={() => { setEmail(login); setName(''); setAdding(true); }}>
                  Give sales access
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {viewing && <SalespersonActivityModal key={viewing.id} person={viewing} onClose={() => setViewing(null)} />}

      <Modal
        isOpen={editing !== null}
        onClose={() => { if (!busy) setEditing(null); }}
        title="Edit salesperson"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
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
          <div className="flex justify-end gap-2">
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
