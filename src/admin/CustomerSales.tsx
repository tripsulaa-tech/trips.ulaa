import AppSelect from '../components/ui/AppSelect';
import { useEffect, useRef, useState } from 'react';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../services/supabase';
import type { Enquiry, Payment } from '../types/types-index';
import { logActivityOnce } from '../services/api/enquiries/activity';
import { CLAIM_AFTER_PAYMENT_HINT, CLAIM_SOURCES, REFERRAL_UPDATE_EVENT, canClaimReferral, claimEnquiry, claimInputOk, useOwnership } from './enquiries/ownership';
import { CaretDown } from '@phosphor-icons/react';
import { action, card, field, money, outlineBtn, primary } from './salesCredit';
// The same payment building blocks the admin Payment form is made of, so sales and admin see one model.
import Select from '../components/ui/Select';
import MethodReferenceFields from './enquiries/MethodReferenceFields';
import { INVOICE_TYPE_LABEL, PAYMENT_METHOD_OPTIONS, parseNonNegative, reconcilePaymentType } from './enquiries/AdminEnquiryCommon';
import { PAYMENT_TYPE_LOG_LABEL } from '../services/api/enquiries/shared';
import { FORM_INPUT_CLASS } from '../constants/formStyles';
import { useConfirm } from '../components/ui/useConfirm';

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
  const confirm = useConfirm();
  const [amount, setAmount] = useState<number | ''>('');
  const [cappedAt, setCappedAt] = useState<number | null>(null);
  const [typePick, setTypePick] = useState<string | null>(null);
  const [method, setMethod] = useState('');
  const [ref, setRef] = useState('');
  const [invoice, setInvoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [request, setRequest] = useState(() => crypto.randomUUID());
  const [revision, reload] = useState(0);
  const [claimOpen, setClaimOpen] = useState(false);
  const [src, setSrc] = useState('');
  const [claimNote, setClaimNote] = useState('');
  const owner = useOwnership(e.id);
  const [params] = useSearchParams();
  const payRef = useRef<HTMLFormElement>(null);
  const [receiptsOpen, setReceiptsOpen] = useState(false);
  // Set when the credit prompt should pull the salesperson's eye (right after the payment that completes the booking).
  const claimRef = useRef<HTMLDivElement>(null);
  const [claimFocus, setClaimFocus] = useState(false);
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
  // Live: a payment, a status change or an ownership change by anyone updates this card at once.
  useLiveRefresh(['payments', 'enquiries', 'referrals'], () => reload((v) => v + 1));
  // An admin's decision on a claim (approved / not approved) updates this card straight away.
  useEffect(() => {
    const again = () => reload((v) => v + 1);
    window.addEventListener(REFERRAL_UPDATE_EVENT, again);
    return () => window.removeEventListener(REFERRAL_UPDATE_EVENT, again);
  }, []);
  // Arriving from the enquiries table's payment button (?pay=1): take the salesperson straight to the form.
  const wantsPay = params.get('pay') === '1';
  useEffect(() => {
    if (wantsPay && account) payRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [wantsPay, account]);
  useEffect(() => {
    if (claimFocus && account) {
      claimRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setClaimFocus(false);
    }
  }, [claimFocus, account]);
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
      !(await confirm({
        title: 'Record payment?',
        message:
          'Record ' + money(Number(amount)) + ' received from ' + e.full_name + ' by ' + method +
          '? Only an admin can correct this.',
        confirmLabel: 'Record payment',
        variant: 'default',
      }))
    )
      return;
    setBusy(true);
    const paidNow = Number(amount);
    const paidBy = method;
    const paidRef = ref.trim();
    // Would this payment settle the booking, and could this salesperson then ask for the credit?
    const completesBooking = kind === 'Payment' && (account?.total_amount || 0) > 0
      && account!.amount_paid + paidNow - (account!.refund_amount || 0) >= (account!.total_amount || 0);
    const askForCredit = completesBooking
      && canClaimReferral(sales, e, owner && { seller: account!.seller, pending: account!.claim_pending, coded: owner.coded, paid: true });
    // A claim goes through the exact same function as the claim in Log Call Outcome, so the two
    // screens write identical data (same note format, same RPC) and refresh the same ownership cache.
    let failure = '';
    if (kind === 'Claim') {
      try { await claimEnquiry(e.id, { source: src, note: claimNote }); }
      catch (err) { failure = (err as Error).message; }
    } else {
      const { error } = await supabase.rpc('sales_collect_payment', {
        p_id: e.id,
        p_amount: Number(amount),
        p_method: method,
        p_utr: ref,
        p_request: request,
        p_invoice: invoice || null,
      });
      failure = error?.message ?? '';
      if (!failure) {
        // Written for the Activity Timeline, which adds who recorded it; skipped if the database already logged it.
        const typeLabel = PAYMENT_TYPE_LOG_LABEL[payKind] || 'Payment';
        await logActivityOnce(
          e.id,
          typeLabel + ' received',
          money(paidNow) + ' · ' + paidBy + (paidRef ? ' · Ref ' + paidRef : '') + ' · collected by sales' + (completesBooking ? ' · booking fully paid' : ''),
          r => /received|collected/i.test(r.action) || /collected/i.test(r.details || ''),
          20 * 1000,
        );
      }
    }
    setBusy(false);
    if (failure) {
      setMessage(failure);
      return;
    }
    setRequest(crypto.randomUUID());
    setAmount('');
    setCappedAt(null);
    setTypePick(null);
    setMethod('');
    setRef('');
    setInvoice('');
    setSrc('');
    setClaimNote('');
    setClaimOpen(false);
    setMessage(
      kind === 'Claim' ? 'Claim sent for admin review.' : 'Payment recorded.',
    );
    setAccount(undefined);
    reload((v) => v + 1);
    refresh();
    // Fully paid: ask straight away whether they want to claim the credit for this traveller.
    if (askForCredit && await confirm({
      title: 'Fully paid - claim your credit?',
      message: e.full_name + ' has now paid in full. If you brought this traveller, send your referral claim for admin approval.',
      confirmLabel: 'Claim credit',
      variant: 'default',
    })) {
      setClaimOpen(true);
      setClaimFocus(true);
    }
  }
  const chip = 'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-button font-semibold ';
  // Credit can be requested only once the booking is paid in full.
  const paidInFull = (account.total_amount || 0) > 0 && account.amount_paid - (account.refund_amount || 0) >= (account.total_amount || 0);
  // Same rule as the Log Call Outcome popup (canClaimReferral), fed with the live account state.
  const canClaim = canClaimReferral(sales, e, owner && { seller: account.seller, pending: account.claim_pending, coded: owner.coded, paid: paidInFull });
  const amountNum = amount === '' ? 0 : amount;
  const selectedInvoice = pending.find((p) => p.id === invoice);
  // Payment Type works like the admin form: pick it by hand, or let it follow the amount
  // (the whole total = Full Payment, less = Advance; exactly what's owed = Balance, less = Installment).
  const firstPayment = account.amount_paid <= 0;
  const typeOptions = firstPayment
    ? [{ value: 'full_payment', label: 'Full Payment' }, { value: 'advance', label: 'Advance' }]
    : [{ value: 'balance', label: 'Balance' }, { value: 'installment', label: 'Installment' }];
  const payKind = selectedInvoice
    ? selectedInvoice.payment_type
    : reconcilePaymentType((typePick ?? (firstPayment ? 'advance' : 'installment')) as 'advance' | 'installment', amountNum, account.total_amount || null, account.amount_paid) as keyof typeof INVOICE_TYPE_LABEL;
  const switchedNote = !selectedInvoice && typePick && amountNum > 0 && payKind !== typePick
    ? ({
        balance: 'Switched to Balance - this payment clears the full amount owed.',
        installment: 'Switched to Installment - this is less than the balance owed.',
        full_payment: 'Switched to Full Payment - this payment covers the whole total.',
        advance: 'Switched to Advance - this is less than the full total.',
      } as Record<string, string>)[payKind]
    : '';
  const refShort = method !== '' && method !== 'Cash' && ref.trim().length > 0 && ref.trim().length < 3;
  const canRecord = !busy && amountNum > 0 && amountNum <= balance && !!method && (method === 'Cash' || ref.trim().length >= 3) && (!pending.length || !!invoice);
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
              : owner?.coded
                ? <span className={chip + 'bg-info-bg text-info-fg'}>Referral code used</span>
                : <span className={chip + 'bg-background-warm text-dark-muted'}>No referral</span>}
          <span className="text-dark-muted">Handler · {account.handler || 'Team'}</span>
        </div>
        <Link className={action} to={sales && !account.seller && !account.claim_pending ? '/admin/referrals' : '/admin/referrals?customer=' + e.id}>
          {sales ? 'My earnings' : 'Manage credit & handler'}
        </Link>
      </div>
      {sales && !paidInFull && !account.seller && !account.claim_pending && !owner?.coded && !e.cancelled_at && !e.is_no_show && e.journey_stage !== 'not_interested' && !!e.trip_id && (
        <p className="rounded-md bg-background-warm px-3 py-2 text-xs text-dark-muted">{CLAIM_AFTER_PAYMENT_HINT}</p>
      )}
      {canClaim && (
        <div ref={claimRef} className="rounded-md border-2 border-primary/40 bg-primary/5 p-3 space-y-2">
          {/* Shown for as long as the credit can still be claimed, so a fully paid traveller is never missed. */}
          <div>
            <p className="font-display font-bold text-dark">Fully paid - claim your credit</p>
            <p className="text-xs text-dark-muted">{e.full_name} has paid in full. If you brought this traveller, send your referral claim for admin approval.</p>
          </div>
          <button type="button" className="flex w-full items-center justify-between font-button font-semibold text-primary" aria-expanded={claimOpen} onClick={() => setClaimOpen(v => !v)}>
            I brought this traveller
            <CaretDown size={16} className={claimOpen ? 'rotate-180' : ''} />
          </button>
          {claimOpen && (
            <form className="flex flex-wrap gap-2" onSubmit={(ev) => { ev.preventDefault(); void submit('Claim'); }}>
              <AppSelect className="w-full sm:w-56" aria-label="Source" value={src} onChange={ev => setSrc(ev.target.value)}>
                <option value="">How did they reach you?</option>
                {CLAIM_SOURCES.map(v => <option key={v}>{v}</option>)}
              </AppSelect>
              <input className={field + ' flex-1 min-w-[10rem]'} maxLength={200} aria-label="Note"
                placeholder={src === 'Other' ? 'Describe how (required)' : 'Note (optional)'}
                value={claimNote} onChange={ev => setClaimNote(ev.target.value)} />
              <button disabled={busy || !claimInputOk(src, claimNote)} className={outlineBtn}>Send for approval</button>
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
            <form ref={payRef} className="space-y-4 rounded-md bg-background-warm/60 p-3" onSubmit={(ev) => { ev.preventDefault(); if (canRecord) void submit('Payment'); }}>
              <p className="font-display font-bold text-dark">Record payment</p>
              {!!pending.length && (
                <div>
                  <span className="block text-sm font-medium text-dark mb-1">Open Invoice</span>
                  <AppSelect aria-label="Pending invoice" required className="w-full" value={invoice}
                    onChange={(ev) => { setInvoice(ev.target.value); setCappedAt(null); setAmount(pending.find((p) => p.id === ev.target.value)?.amount ?? ''); }}>
                    <option value="">Choose open invoice</option>
                    {pending.map((p) => <option key={p.id} value={p.id}>{p.invoice_number} · {money(p.amount)}</option>)}
                  </AppSelect>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cs-pay-amount-paid" className="block text-sm font-medium text-dark mb-1">Amount Being Paid Now (₹)</label>
                  <input
                    id="cs-pay-amount-paid"
                    type="number"
                    min={0}
                    max={balance}
                    step={1}
                    inputMode="numeric"
                    value={amount}
                    readOnly={!!pending.length}
                    className={FORM_INPUT_CLASS + (pending.length ? ' opacity-60 cursor-not-allowed' : '')}
                    placeholder="e.g. 5000"
                    onChange={(ev) => {
                      const typed = parseNonNegative(ev.target.value);
                      if (typed !== '' && typed > balance) { setCappedAt(balance); setAmount(balance); }
                      else { setCappedAt(null); setAmount(typed); }
                    }}
                  />
                  {cappedAt != null && cappedAt === balance && (
                    <p className="text-2xs text-dark-muted mt-1">Limited to the {account.amount_paid > 0 ? 'balance owed' : 'total amount'} of {money(balance)}.</p>
                  )}
                </div>
                <div>
                  <label htmlFor="cs-pay-type" className="block text-sm font-medium text-dark mb-1">Payment Type</label>
                  {selectedInvoice ? (
                    <div className="w-full px-3 py-2 rounded-md border-2 border-background-warm bg-white text-sm text-dark-muted">{INVOICE_TYPE_LABEL[payKind] ?? '—'}</div>
                  ) : (
                    <Select
                      inputId="cs-pay-type"
                      value={payKind}
                      options={typeOptions}
                      onChange={(val) => {
                        setTypePick(val);
                        // Full Payment / Balance mean "collect everything still owed", so fill that in.
                        if ((val === 'full_payment' || val === 'balance') && balance > 0) { setCappedAt(null); setAmount(balance); }
                      }}
                    />
                  )}
                  {switchedNote && <p role="status" className="text-2xs text-dark-muted mt-1">{switchedNote}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <MethodReferenceFields
                  idPrefix="cs-pay"
                  methodLabel="Payment Method"
                  value={method}
                  onChange={(val) => { setMethod(val); if (val === 'Cash') setRef(''); }}
                  utrValue={ref}
                  onUtrChange={setRef}
                  options={PAYMENT_METHOD_OPTIONS}
                  utrPlaceholderExample="e.g. 426817XXXXXX"
                  inputClassName="w-full px-3 py-2 rounded-md border-2 border-background-warm bg-white text-sm focus:border-primary outline-none"
                  utrError={refShort ? 'Enter the transaction reference (at least 3 characters).' : undefined}
                />
              </div>
              <button disabled={!canRecord} className={primary + ' w-full'}>Record payment</button>
            </form>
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
