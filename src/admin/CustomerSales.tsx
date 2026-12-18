import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../services/supabase';
import type { Enquiry, Payment } from '../types/types-index';
import { downloadInvoicePdf, invoiceAsFile } from '../utils/invoicePdf';
import { action, card, field, money, primary } from './salesCredit';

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
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong>Referred by {account.seller || '—'}</strong>
          <p className="text-dark-muted">
            Handler · {account.handler || 'Team'}
          </p>
        </div>
        <Link className={action} to={sales && !account.seller && !account.claim_pending ? '/admin/referrals' : '/admin/referrals?customer=' + e.id}>
          {sales ? 'View my referrals' : 'Manage credit & handler'}
        </Link>
      </div>
      {account.claim_pending && <p>Referral claim awaiting admin review</p>}
      {sales && !account.claim_pending && !account.seller && !e.cancelled_at && !e.is_no_show && e.journey_stage !== 'not_interested' && e.trip_id && (
        <details>
          <summary className="cursor-pointer text-primary font-medium">
            I brought this traveller
          </summary>
          <form
            className="mt-2 flex flex-wrap gap-2"
            onSubmit={(ev) => {
              ev.preventDefault();
              void submit('Claim');
            }}
          >
            <input
              className={field + ' flex-1'}
              required
              minLength={3}
              maxLength={500}
              placeholder="Evidence, e.g. first contact date and source"
              aria-label="Referral evidence"
              value={proof}
              onChange={(ev) => setProof(ev.target.value)}
            />
            <button disabled={busy} className={action}>
              Request approval
            </button>
          </form>
        </details>
      )}
      {sales && (
        <>
          <div className="flex flex-wrap gap-4 border-t border-stone-100 pt-3">
            <span>
              Price ·{' '}
              {account.total_amount
                ? money(account.total_amount)
                : 'Awaiting admin quote'}
            </span>
            <span>Received · {money(account.amount_paid)}</span>
            <strong>Due · {account.total_amount && !e.cancelled_at && !e.is_no_show ? money(balance) : '—'}</strong>
          </div>
          {open && (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(ev) => {
                ev.preventDefault();
                void submit('Payment');
              }}
            >
              {!!pending.length && (
                <select
                  required
                  className={field}
                  aria-label="Pending invoice"
                  value={invoice}
                  onChange={(ev) => {
                    setInvoice(ev.target.value);
                    setAmount(
                      String(
                        pending.find((p) => p.id === ev.target.value)?.amount ??
                          '',
                      ),
                    );
                  }}
                >
                  <option value="">Choose open invoice</option>
                  {pending.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.invoice_number} · {money(p.amount)}
                    </option>
                  ))}
                </select>
              )}
              <input
                className={field + ' w-32'}
                aria-label="Amount received"
                type="number"
                min="0.01"
                max={balance}
                required
                step="0.01"
                readOnly={!!pending.length}
                placeholder="Amount ₹"
                value={amount}
                onChange={(ev) => setAmount(ev.target.value)}
              />
              <select
                className={field}
                aria-label="Method"
                value={method}
                onChange={(ev) => setMethod(ev.target.value)}
              >
                {['UPI', 'Bank', 'Cash', 'Other'].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              {method !== 'Cash' && (
                <input
                  className={field}
                  required
                  minLength={3}
                  maxLength={100}
                  placeholder="UTR / reference"
                  aria-label="Transaction reference"
                  value={ref}
                  onChange={(ev) => setRef(ev.target.value)}
                />
              )}
              <button disabled={busy} className={primary}>
                Record payment
              </button>
            </form>
          )}
          {account.booking_id && (
            <div className="flex gap-2 flex-wrap">
              <button
                disabled={busy}
                className={action}
                onClick={() => pdf(false, account)}
              >
                Download invoice
              </button>
              {typeof navigator.share === 'function' && (
                <button
                  disabled={busy}
                  className={action}
                  onClick={() => pdf(true, account)}
                >
                  Share invoice
                </button>
              )}
            </div>
          )}
        </>
      )}
      {!!account.payments.length && (
        <details>
          <summary className="cursor-pointer">
            Receipts & collectors ({account.payments.length})
          </summary>
          {account.payments.map((p) => (
            <p className="py-1 break-words" key={p.id}>
              {new Date(p.paid_at).toLocaleDateString('en-IN')} ·{' '}
              {p.invoice_number} · {p.payment_type} · {money(p.amount)} ·{' '}
              {p.status} · {p.payment_method} {p.utr_number} ·{' '}
              {p.collector || '—'}
            </p>
          ))}
        </details>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
