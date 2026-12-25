import AppSelect from '../components/ui/AppSelect';
import { useEffect, useState } from 'react';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { Link } from 'react-router-dom';
import { supabase } from '../services/supabase';
import type { Enquiry, Payment } from '../types/types-index';
import { CLAIM_AFTER_PAYMENT_HINT, CLAIM_SOURCES, REFERRAL_UPDATE_EVENT, canClaimReferral, claimEnquiry, claimInputOk, useOwnership } from './enquiries/ownership';
import { CaretDown, Handshake } from '@phosphor-icons/react';
import { card, field, outlineBtn } from './salesCredit';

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
  const [busy, setBusy] = useState(false);
  const [revision, reload] = useState(0);
  const [claimOpen, setClaimOpen] = useState(false);
  const [src, setSrc] = useState('');
  const [claimNote, setClaimNote] = useState('');
  const owner = useOwnership(e.id);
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
  if (!account) return <p role="status">{message || 'Loading account…'}</p>;
  // Payments are recorded from the Payment Overview in the Booking Journey (same as admin), not here.
  async function submitClaim() {
    if (busy) return;
    setBusy(true);
    let failure = '';
    // A claim goes through the exact same function as the claim in Log Call Outcome, so the two
    // screens write identical data (same note format, same RPC) and refresh the same ownership cache.
    try { await claimEnquiry(e.id, { source: src, note: claimNote }); }
    catch (err) { failure = (err as Error).message; }
    setBusy(false);
    if (failure) {
      setMessage(failure);
      return;
    }
    setSrc('');
    setClaimNote('');
    setClaimOpen(false);
    setMessage('Claim sent for admin review.');
    setAccount(undefined);
    reload((v) => v + 1);
    refresh();
  }
  const chip = 'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-button font-semibold ';
  // Credit can be requested only once the booking is paid in full.
  const paidInFull = (account.total_amount || 0) > 0 && account.amount_paid - (account.refund_amount || 0) >= (account.total_amount || 0);
  // Same rule as the Log Call Outcome popup (canClaimReferral), fed with the live account state.
  const canClaim = canClaimReferral(sales, e, owner && { seller: account.seller, pending: account.claim_pending, coded: owner.coded, paid: paidInFull });
  return (
    <section className={card}>
      <p className="text-dark text-base font-display font-bold flex items-center gap-2">
        <Handshake size={18} className="shrink-0 text-primary" aria-hidden="true" /> Referral &amp; handler
      </p>
      {/* Two tidy tiles: who referred, and who handles this traveller. */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-md bg-background-warm/60 px-3 py-2 min-w-0">
          <p className="text-2xs font-button font-semibold uppercase tracking-wide text-dark-muted">Referral</p>
          <div className="mt-1 min-w-0">
            {account.seller
              ? <span className={chip + 'bg-success-bg text-success-fg max-w-full truncate'} title={'Referred by ' + account.seller}>{account.seller}</span>
              : account.claim_pending
                ? <span className={chip + 'bg-warning-bg text-warning-fg'}>Claim under review</span>
                : owner?.coded
                  ? <span className={chip + 'bg-info-bg text-info-fg'}>Code used</span>
                  : <span className={chip + 'bg-white text-dark-muted'}>No referral</span>}
          </div>
        </div>
        <div className="rounded-md bg-background-warm/60 px-3 py-2 min-w-0">
          <p className="text-2xs font-button font-semibold uppercase tracking-wide text-dark-muted">Handler</p>
          <p className="mt-1 text-sm font-semibold text-dark truncate" title={account.handler || 'Team'}>{account.handler || 'Team'}</p>
        </div>
      </div>
      <Link className={outlineBtn + ' w-full'} to={sales && !account.seller && !account.claim_pending ? '/admin/referrals' : '/admin/referrals?customer=' + e.id}>
        {sales ? 'My earnings' : 'Manage credit & handler'}
      </Link>
      {sales && !paidInFull && !account.seller && !account.claim_pending && !owner?.coded && !e.cancelled_at && !e.is_no_show && e.journey_stage !== 'not_interested' && !!e.trip_id && (
        <p className="rounded-md bg-background-warm px-3 py-2 text-xs text-dark-muted">{CLAIM_AFTER_PAYMENT_HINT}</p>
      )}
      {canClaim && (
        <div className="rounded-md border-2 border-primary/40 bg-primary/5 p-3 space-y-2">
          {/* Shown for as long as the credit can still be claimed, so a fully paid traveller is never missed. */}
          <div>
            <p className="font-display font-bold text-dark">Fully paid - claim your credit</p>
            <p className="text-xs text-dark-muted">{e.full_name} has paid in full. If you brought this traveller, send your referral claim for admin approval.</p>
          </div>
          <button type="button" className="flex w-full items-center justify-between font-button font-semibold text-primary rounded-md min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1" aria-expanded={claimOpen} onClick={() => setClaimOpen(v => !v)}>
            I brought this traveller
            <CaretDown size={16} className={claimOpen ? 'rotate-180' : ''} />
          </button>
          {claimOpen && (
            <form className="flex flex-wrap gap-2" onSubmit={(ev) => { ev.preventDefault(); void submitClaim(); }}>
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
      {message && <p role="status" className="rounded-md bg-background-warm px-3 py-2 text-dark">{message}</p>}
    </section>
  );
}
