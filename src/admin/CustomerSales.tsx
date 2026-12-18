import AppSelect from '../components/ui/AppSelect';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../services/supabase';
import type { Enquiry, Payment } from '../types/types-index';
import { downloadInvoicePdf, invoiceAsFile } from '../utils/invoicePdf';
import { CLAIM_SOURCES, CLAIM_WHEN } from './enquiries/ownership';
import { CaretDown } from '@phosphor-icons/react';
import { action, card, field, money, outlineBtn, primary } from './salesCredit';

type Account = Pick<
  Enquiry,
  | 'amount_paid'
  | 'total_amount'
  | 'booking_id'
  | 'booking_amount'
  | 'discount_amount'
  | 'refund_amount'
> & {
  seller: string | null;
  claim_pending: boolean;
  handler: string | null;
  payments: (Payment & { collector: string })[];
};

export default function CustomerSales({
  enquiry: e,
  sales,
  refresh,
}: {
  enquiry: Enquiry;
  sales: boolean;
  refresh: () => void;
}) {
  const [account, setAccount] = useState<Account>();
  const [message, setMessage] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('UPI');
  const [proof, setProof] = useState('');
  const [ref, setRef] = useState('');
  const [invoice, setInvoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [request, setRequest] = useState(() => crypto.randomUUID());
  const [revision, reload] = useState(0);
  const [claimOpen, setClaimOpen] = useState(false);
  const [src, setSrc] = useState('');
  const [when, setWhen] = useState('');
  const setClaim = (a: string, b: string, note = proof.split(' · ').slice(2).join(' · ')) => { setSrc(a); setWhen(b); setProof([a, b, note.trim()].filter(Boolean).join(' · ')); };
  const [receiptsOpen, setReceiptsOpen] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.rpc('customer_account', { p_id: e.id }).then(({ data, error }) => {
      if (!active) return;
      if (error || !data) setMessage(error?.message || 'Account unavailable');
      else setAccount(data);
    });
    return () => {
      active = false;
    };
  }, [e, revision]);
  if (!account) return <p role="status">{message || 'Loading account…'}</p>;
  const balance =
    (Math.round((account.total_amount || 0) * 100) -
      Math.round(account.amount_paid * 100)) /
    100;
  const pending = account.payments.filter(
    (p) => p.status === 'pending' && p.payment_type !== 'refund',
  );
  const open =
    balance > 0 &&
    e.journey_stage !== 'new_enquiry' &&
    !e.cancelled_at &&
    !e.is_no_show &&
    !account.refund_amount &&
    e.booking_status !== 'completed' &&
    e.status !== 'closed';
  async function submit(kind: 'Claim' | 'Payment') {
    if (busy) return;
    if (
      kind === 'Payment' &&
      !confirm(
        'Record ' +
          money(Number(amount)) +
          ' received from ' +
          e.full_name +
          ' by ' +
          method +
          '? Only an admin can correct this.',
      )
    )
      return;
    setBusy(true);
    const { error } =
      kind === 'Claim'
        ? await supabase.rpc('sales_action', {
            p_id: e.id,
            p_note: proof,
            p_action: kind,
          })
        : await supabase.rpc('sales_collect_payment', {
            p_id: e.id,
            p_amount: Number(amount),
            p_method: method,
            p_utr: ref,
            p_request: request,
            p_invoice: invoice || null,
          });
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setRequest(crypto.randomUUID());
    setAmount('');
    setRef('');
    setInvoice('');
    setMessage(
      kind === 'Claim' ? 'Claim sent for admin review.' : 'Payment recorded.',
    );
    setAccount(undefined);
    reload((v) => v + 1);
    refresh();
  }
  async function pdf(share: boolean, a: Account) {
    setBusy(true);
    try {
      const customer = { ...e, ...a };
      if (share && navigator.share) {
        const file = await invoiceAsFile(customer, a.payments);
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file] });
          return;
        }
      }
      await downloadInvoicePdf(customer, a.payments);
    } catch (err) {
      if ((err as Error).name !== 'AbortError')
        setMessage('Invoice unavailable. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  const chip = 'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-button font-semibold ';
  const canClaim = sales && !account.claim_pending && !account.seller && !e.cancelled_at && !e.is_no_show && e.journey_stage !== 'not_interested' && !!e.trip_id;
  const due = account.total_amount && !e.cancelled_at && !e.is_no_show ? money(balance) : '—';
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display font-bold text-dark">Referral &amp; payment</h3>
          {account.seller
            ? <span className={chip + 'bg-success-bg text-success-fg'}>Referred by {account.seller}</span>
            : account.claim_pending
              ? <span className={chip + 'bg-warning-bg text-warning-fg'}>Claim under review</span>
              : <span className={chip + 'bg-background-warm text-dark-muted'}>No referral</span>}
          <span className="text-dark-muted">Handler · {account.handler || 'Team'}</span>
        </div>
        <Link className={action} to={sales && !account.seller && !account.claim_pending ? '/admin/referrals' : '/admin/referrals?customer=' + e.id}>
          {sales ? 'My earnings' : 'Manage credit & handler'}
        </Link>
      </div>
      {canClaim && (
        <div className="rounded-md bg-background-warm p-3 space-y-2">
          <button type="button" className="flex w-full items-center justify-between font-button font-semibold text-primary" aria-expanded={claimOpen} onClick={() => setClaimOpen(v => !v)}>
            I brought this traveller
            <CaretDown size={16} className={claimOpen ? 'rotate-180' : ''} />
          </button>
          {claimOpen && (
            <form className="flex flex-wrap gap-2" onSubmit={(ev) => { ev.preventDefault(); void submit('Claim'); }}>
              <AppSelect className="w-full sm:w-56" aria-label="Source" value={src} onChange={ev => setClaim(ev.target.value, when)}>
                <option value="">How did they reach you?</option>
                {CLAIM_SOURCES.map(v => <option key={v}>{v}</option>)}
              </AppSelect>
              <AppSelect className="w-full sm:w-56" aria-label="First contact" value={when} onChange={ev => setClaim(src, ev.target.value)}>
                <option value="">When?</option>
                {CLAIM_WHEN.map(v => <option key={v}>{v}</option>)}
              </AppSelect>
              <input className={field + ' flex-1 min-w-[10rem]'} maxLength={200} aria-label="Note"
                placeholder={src === 'Other' ? 'Describe how (required)' : 'Note (optional)'}
                onChange={ev => setClaim(src, when, ev.target.value)} />
              <button disabled={busy || !src || !when || (src === 'Other' && proof.split(' · ').length < 3)} className={outlineBtn}>Send for approval</button>
            </form>
          )}
        </div>
      )}
      {sales && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[['Price', account.total_amount ? money(account.total_amount) : 'Awaiting quote'], ['Received', money(account.amount_paid)], ['Due', due]].map(([k, v]) => (
              <div key={k} className={'rounded-md py-2 px-1 ' + (k === 'Due' ? 'bg-primary/10 text-primary' : 'bg-background-warm')}>
                <p className="text-xs text-dark-muted">{k}</p>
                <p className="font-display font-bold">{v}</p>
              </div>
            ))}
          </div>
          {open && (
            <form className="grid grid-cols-2 sm:grid-cols-4 gap-2" onSubmit={(ev) => { ev.preventDefault(); void submit('Payment'); }}>
              {!!pending.length && (
                <AppSelect required className="col-span-2 sm:col-span-4" aria-label="Pending invoice" value={invoice}
                  onChange={(ev) => { setInvoice(ev.target.value); setAmount(String(pending.find((p) => p.id === ev.target.value)?.amount ?? '')); }}>
                  <option value="">Choose open invoice</option>
                  {pending.map((p) => <option key={p.id} value={p.id}>{p.invoice_number} · {money(p.amount)}</option>)}
                </AppSelect>
              )}
              <input className={field + ' [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none'} aria-label="Amount received" type="number" min="0.01" max={balance} required step="0.01"
                readOnly={!!pending.length} placeholder="Amount ₹" value={amount} onChange={(ev) => setAmount(ev.target.value)} />
              <AppSelect aria-label="Method" value={method} onChange={(ev) => setMethod(ev.target.value)}>
                {['UPI', 'Bank', 'Cash', 'Other'].map((m) => <option key={m}>{m}</option>)}
              </AppSelect>
              {method !== 'Cash' && (
                <input className={field + ' col-span-2'} required minLength={3} maxLength={100} placeholder="UTR / reference"
                  aria-label="Transaction reference" value={ref} onChange={(ev) => setRef(ev.target.value)} />
              )}
              <button disabled={busy} className={primary + ' col-span-2 sm:col-span-4'}>Record payment</button>
            </form>
          )}
          {account.booking_id && (
            <div className="flex gap-2 flex-wrap">
              <button disabled={busy} className={outlineBtn} onClick={() => pdf(false, account)}>Download invoice</button>
              {typeof navigator.share === 'function' && <button disabled={busy} className={outlineBtn} onClick={() => pdf(true, account)}>Share invoice</button>}
            </div>
          )}
        </>
      )}
      {!!account.payments.length && (
        <div>
          <button type="button" className="flex w-full items-center justify-between font-button font-semibold" aria-expanded={receiptsOpen} onClick={() => setReceiptsOpen(v => !v)}>
            Receipts ({account.payments.length})
            <CaretDown size={16} className={receiptsOpen ? 'rotate-180' : ''} />
          </button>
          {receiptsOpen && account.payments.map((p) => (
            <div key={p.id} className="mt-2 rounded-md bg-background-warm p-3 flex flex-wrap justify-between gap-x-4 gap-y-0.5">
              <span className="font-semibold">{money(p.amount)} · {p.payment_method}</span>
              <span className="text-dark-muted">{new Date(p.paid_at).toLocaleDateString('en-IN')} · {p.invoice_number}</span>
              <span className="w-full text-xs text-dark-muted break-words">{p.payment_type} · {p.status}{p.utr_number ? ' · ' + p.utr_number : ''} · Collected by {p.collector || '—'}</span>
            </div>
          ))}
        </div>
      )}
      {message && <p role="status" className="rounded-md bg-background-warm px-3 py-2 text-dark">{message}</p>}
    </section>
  );
}
