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
  name: 'Name', phone: 'Phone number', email: 'Email', emergency_contact: 'Emergency contact', city: 'City', other: 'Something else',
};
const TABS: { id: ChangeRequestStatus; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'done', label: 'Done' },
  { id: 'rejected', label: 'Rejected' },
];

/** Details customers asked to change on a booking. Apply writes the new value onto that one booking; Mark done only closes the request. */
export default function AdminChangeRequests() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<ChangeRequestStatus>('open');
  const [rows, setRows] = useState<ChangeRequest[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    setRows(null);
    fetchChangeRequests(tab).then(setRows).catch(() => { setFailed(true); toast.error("Couldn't load change requests."); });
  }, [tab, toast]);
  useEffect(() => { load(); }, [load]);

  async function act(r: ChangeRequest, status: 'done' | 'rejected', apply: boolean) {
    if (busy) return;
    if (apply && r.field === 'email') {
      const ok = await confirm({
        title: 'Change the booking email?',
        message: "The customer sees their trips by the email they sign in with. If the new email isn't the one they sign in with, this booking will disappear from their account.",
        confirmLabel: 'Apply change', cancelLabel: 'Cancel', variant: 'default',
      });
      if (!ok) return;
    }
    setBusy(r.id);
    try {
      await resolveChangeRequest(r.id, status, apply);
      toast.success(status === 'rejected' ? 'Request rejected' : apply ? 'Change applied to the booking' : 'Marked as done');
      setRows((list) => (list ?? []).filter((x) => x.id !== r.id));
    } catch (e) {
      toast.error(`Couldn't update: ${(e as { message?: string })?.message ?? 'please try again.'}`);
    } finally { setBusy(null); }
  }

  return (
    <AdminLayout title="Change requests" subtitle="Details customers asked to change on their booking. Nothing changes on a booking until you apply it." scrollRestorationReady={rows !== null || failed}>
      <div className="space-y-4">
        <div className="flex gap-2" role="group" aria-label="Request status">
          {TABS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)} className={`rounded-lg border-2 px-4 py-1.5 text-sm font-button font-semibold transition-colors ${tab === t.id ? 'border-primary bg-primary text-white' : 'border-background-warm text-dark-muted hover:border-primary/30'}`}>{t.label}</button>
          ))}
        </div>

        {failed ? <LoadErrorState what="change requests" onRetry={load} />
          : rows === null ? <p className="py-10 text-center text-sm text-dark-muted" role="status">Loading…</p>
          : rows.length === 0 ? <p className="rounded-lg bg-white p-8 text-center text-sm text-dark-muted shadow-card">{tab === 'open' ? 'No open requests. All caught up.' : `No ${tab} requests.`}</p>
          : (
            <ul className="space-y-3">
              {rows.map((r) => {
                const canApply = r.field !== 'other' && !!r.enquiry_id;
                return (
                  <li key={r.id} className="rounded-xl bg-white p-4 shadow-card sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-dark">{r.customer_name ?? 'Customer'}{r.booking_id ? ` · ${r.booking_id}` : ''}</p>
                        <p className="break-words text-xs text-dark-muted">{[r.trip_title, r.customer_email].filter(Boolean).join(' · ')}</p>
                      </div>
                      <p className="text-xs text-dark-muted">{formatDate(r.created_at, { month: 'short', hour: 'numeric', minute: '2-digit' })}</p>
                    </div>

                    <div className="mt-3 rounded-lg bg-background p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-dark-muted">{FIELD_LABEL[r.field]}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                        {r.current_value !== null && <><span className="break-all text-dark-muted line-through">{r.current_value || 'empty'}</span><ArrowRight size={14} className="text-dark-muted" aria-hidden="true" /></>}
                        <span className="break-all font-semibold text-dark">{r.new_value}</span>
                      </div>
                      {r.note && <p className="mt-2 break-words text-sm text-dark">“{r.note}”</p>}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {r.enquiry_id && <Link to={`/admin/enquiries/${r.enquiry_id}`} className="text-sm font-semibold text-primary underline">Open booking</Link>}
                      <div className="flex-1" />
                      {r.status === 'open' && (
                        <>
                          <Button variant="ghost" size="sm" disabled={busy === r.id} onClick={() => { void act(r, 'rejected', false); }}>Reject</Button>
                          <Button variant="outline" size="sm" disabled={busy === r.id} onClick={() => { void act(r, 'done', false); }}>Mark done</Button>
                          {canApply && <Button variant="primary" size="sm" disabled={busy === r.id} onClick={() => { void act(r, 'done', true); }}>Apply to booking</Button>}
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
      </div>
    </AdminLayout>
  );
}
