import TwoActions from '../../components/ui/TwoActions';
import ListSkeleton from '../../components/ui/ListSkeleton';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import AdminLayout from '../AdminLayout';
import Button from '../../components/ui/Button';
import LoadErrorState from '../../components/ui/LoadErrorState';
import { useToast } from '../../components/ui/useToast';
import { useConfirm } from '../../components/ui/useConfirm';
import {
  fetchChangeRequests, resolveChangeRequest, type ChangeRequest, type ChangeRequestField, type ChangeRequestStatus,
} from '../../services/api/adminAccounts';
import { formatDate } from '../../utils/utils-index';

const FIELD_LABEL: Record<ChangeRequestField, string> = {
  name: 'Name', age: 'Age', phone: 'Phone number', email: 'Email', emergency_contact: 'Emergency contact', city: 'City', other: 'Something else',
};
const TABS: { id: ChangeRequestStatus; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'done', label: 'Done' },
  { id: 'rejected', label: 'Rejected' },
];

/** Details customers asked to change on a booking. Apply writes the new value onto that one booking; Mark done only closes the request. */
interface Group { key: string; rows: ChangeRequest[]; head: ChangeRequest }

/** Fields sent with one tap share a booking and a timestamp: show them as one card. */
function groupRequests(rows: ChangeRequest[]): Group[] {
  const map = new Map<string, Group>();
  for (const r of rows) {
    const key = `${r.enquiry_id ?? `account:${r.customer_email ?? r.id}`}|${r.created_at}`;
    const g = map.get(key);
    if (g) g.rows.push(r); else map.set(key, { key, rows: [r], head: r });
  }
  return [...map.values()];
}

export default function AdminChangeRequests() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<ChangeRequestStatus>('open');
  const [rows, setRows] = useState<ChangeRequest[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchChangeRequests(tab).then((list) => { setFailed(false); setRows(list); }).catch(() => { setFailed(true); toast.error("Couldn't load change requests."); });
  }, [tab, toast]);
  useEffect(() => { load(); }, [load]);

  // Show the loading state again before a retry or a tab switch.
  const clearList = () => { setFailed(false); setRows(null); };

  async function act(g: Group, status: 'done' | 'rejected', apply: boolean) {
    if (busy) return;
    if (apply && g.rows.some((r) => r.field === 'email')) {
      const ok = await confirm({
        title: 'Change the booking email?',
        message: "The customer sees their trips by the email they sign in with. If the new email isn't the one they sign in with, this booking will disappear from their account.",
        confirmLabel: 'Confirm', cancelLabel: 'Cancel', variant: 'default',
      });
      if (!ok) return;
    }
    setBusy(g.key);
    const done = new Set<string>();
    try {
      for (const r of g.rows) {
        await resolveChangeRequest(r.id, status, apply && r.field !== 'other');
        done.add(r.id);
      }
      toast.success(status === 'rejected' ? 'Request rejected' : apply ? 'Changes applied to the booking' : 'Marked as done');
    } catch (e) {
      toast.error(`Couldn't update: ${(e as { message?: string })?.message ?? 'please try again.'}`);
    } finally {
      setRows((list) => (list ?? []).filter((x) => !done.has(x.id)));
      setBusy(null);
    }
  }

  return (
    <AdminLayout title="Change requests" subtitle="Details customers asked to change on their booking. Nothing changes on a booking until you apply it." scrollRestorationReady={rows !== null || failed}>
      <div className="space-y-4">
        <div className="flex gap-2" role="group" aria-label="Request status">
          {TABS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => { if (t.id !== tab) { clearList(); setTab(t.id); } }} className={`rounded-md border-2 px-4 py-1.5 text-sm font-button font-semibold transition-colors ${tab === t.id ? 'border-primary bg-primary text-white' : 'border-background-warm text-dark-muted hover:border-primary/30'} outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px]`}>{t.label}</button>
          ))}
        </div>

        {failed ? <LoadErrorState what="change requests" onRetry={() => { clearList(); load(); }} />
          : rows === null ? <ListSkeleton rows={4} />
          : rows.length === 0 ? <p className="rounded-lg bg-white p-8 text-center text-sm text-dark-muted shadow-card">{tab === 'open' ? 'No open requests. All caught up.' : `No ${tab} requests.`}</p>
          : (
            <ul className="space-y-3">
              {groupRequests(rows).map((g) => {
                const r = g.head;
                const canApply = !!r.enquiry_id && g.rows.some((x) => x.field !== 'other');
                return (
                  <li key={g.key} className="rounded-lg bg-white p-4 shadow-card sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-dark">{r.customer_name ?? 'Customer'}</p>
                        <p className="break-words text-sm font-medium text-primary-dark">{r.enquiry_id ? (r.trip_title ?? 'Trip not found') : 'New account · no booking yet'}{r.booking_id ? ` · ${r.booking_id}` : ''}</p>
                        {r.customer_email && <p className="break-all text-xs text-dark-muted">{r.customer_email}</p>}
                      </div>
                      <p className="text-xs text-dark-muted">{formatDate(r.created_at, { month: 'short', hour: 'numeric', minute: '2-digit' })}</p>
                    </div>

                    <ul className="mt-3 divide-y divide-background-warm rounded-lg bg-background px-3">
                      {g.rows.map((x) => (
                        <li key={x.id} className="py-2.5">
                          <p className="text-2xs font-semibold uppercase tracking-wide text-dark-muted">{FIELD_LABEL[x.field]}</p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm">
                            {x.current_value !== null && <><span className="break-all text-dark-muted line-through">{x.current_value || 'empty'}</span><ArrowRight size={14} className="text-dark-muted" aria-hidden="true" /></>}
                            <span className="break-all font-semibold text-dark">{x.new_value}</span>
                          </div>
                          {x.note && <p className="mt-1 break-words text-sm text-dark">“{x.note}”</p>}
                        </li>
                      ))}
                    </ul>

                    {!r.enquiry_id && r.status === 'open' && (
                      <p className="mt-2 rounded-md bg-background-warm px-3 py-2 text-xs text-dark-muted">This customer has no booking yet, so there is nothing to apply. Save the details on your side, then tap Mark done and they will be told.</p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2"><TwoActions>
                      {r.enquiry_id && <Link to={`/admin/enquiries/${r.enquiry_id}`} className="text-sm font-semibold text-primary underline">Open booking</Link>}
                      <div className="flex-1" />
                      {r.status === 'open' && (
                        <>
                          {canApply && <Button variant="primary" size="sm" disabled={busy === g.key} onClick={() => { void act(g, 'done', true); }}>{g.rows.length > 1 ? 'Apply all' : 'Apply to booking'}</Button>}
                          <Button variant="ghost" size="sm" disabled={busy === g.key} onClick={() => { void act(g, 'rejected', false); }}>Reject</Button>
                          <Button variant="outline" size="sm" disabled={busy === g.key} onClick={() => { void act(g, 'done', false); }}>Mark done</Button>
                        </>
                      )}
                    </TwoActions></div>
                  </li>
                );
              })}
            </ul>
          )}
      </div>
    </AdminLayout>
  );
}
