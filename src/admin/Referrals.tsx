import TwoActions from '../components/ui/TwoActions';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { useCallback, useDeferredValue, useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import AdminLayout from './AdminLayout';
import Disclosure from '../components/ui/Disclosure';
import { AppliedTags, DeskStrip, FiltersButton, SegTabs } from './DeskChrome';
import { CommissionGuide } from './DeskGuides';
import AppSelect from '../components/ui/AppSelect';
import Button from '../components/ui/Button';
import { supabase } from '../services/supabase';
import { SITE_ORIGIN } from '../constants/site';
import { formatDate, formatTime } from '../utils/utils-index';
import { useConfirm } from '../components/ui/useConfirm';
import { CLAIM_AFTER_PAYMENT_HINT, CLAIM_SOURCES, REFERRAL_UPDATE_EVENT, claimEnquiry, claimInputOk } from './enquiries/ownership';
import { useToast } from '../components/ui/useToast';
import { ArrowLeft, CaretDown, CheckCircle, ClipboardText, Clock, Handshake, HourglassMedium, Wallet } from '@phosphor-icons/react';
import { KpiCards, KpiCarousel } from '../components/ui/KpiCards';
import ReferralCustomers, { RolePicker, UI_KEY as CUSTOMERS_UI_KEY } from './ReferralCustomers';
import { usePersistedState } from './usePersistedState';
import { Chip } from './enquiries/AdminEnquiryFilterPanel';
import { TableHeaderBar, TablePagination } from '../components/ui/DataTableChrome';
import { paginate } from '../components/ui/dataTableUtils';
import { useAdminPageSize } from '../hooks/useAdminPageSize';
import {
  action,
  card,
  compactFields,
  field,
  fillPicker,
  chipBase,
  money,
  outlineBtn,
  primary,
  shows,
  stateChip,
  type Hub,
  type Credit,
} from './salesCredit';

function Links({ hub }: { hub: Hub }) {
  const [slug, setSlug] = useState(hub.trips[0]?.slug);
  const [code, setCode] = useState(
    hub.team.find((t) => t.enabled)?.referral_code,
  );
  const [message, setMessage] = useState('');
  if (!code) return <p>No active referral code.</p>;
  const link = SITE_ORIGIN + '/trips/' + slug + '?ref=' + code;
  function download() {
    const a = document.createElement('a');
    a.href = (
      document.getElementById('referral-qr') as HTMLCanvasElement
    ).toDataURL();
    a.download = slug + '-' + code + '.png';
    a.click();
  }
  // Phone: one column (code, QR, trip, link, buttons). From sm up the QR sits beside the text.
  return (
    <div className={card + ' grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-6'}>
      <div className="space-y-1 sm:col-start-1">
        <strong className="text-lg">{code}</strong>
        <p className="text-dark-muted">
          Share your trip link or QR code. Customers can also enter this code on
          the enquiry form.
        </p>
      </div>
      {slug && (
        <div className="flex justify-center sm:col-start-2 sm:row-start-1 sm:row-span-2 sm:items-center">
          <div className="rounded-lg border-2 border-background-warm bg-white p-2">
            <QRCodeCanvas
              id="referral-qr"
              value={link}
              size={512}
              marginSize={4}
              style={{ width: 156, height: 156 }}
            />
          </div>
        </div>
      )}
      <div className="min-w-0 space-y-3 sm:col-start-1">
        {hub.admin && (
          <AppSelect
            aria-label="Salesperson"
            className={field + ' w-full'}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          >
            {hub.team
              .filter((t) => t.enabled)
              .map((t) => (
                <option key={t.user_id} value={t.referral_code}>
                  {t.name}
                </option>
              ))}
          </AppSelect>
        )}
        {slug ? (
          <>
            <AppSelect
              aria-label="Trip"
              className={field + ' w-full'}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            >
              {hub.trips.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.title} · {t.date}
                </option>
              ))}
            </AppSelect>
            {/* One line, so a long link never turns into a wall of broken text. */}
            <p className="truncate rounded-md bg-background-warm/60 px-3 py-2 text-xs text-dark-muted" title={link}>{link}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]"><TwoActions>
              <Button
                variant="primary"
                size="sm"
                className="col-span-2 sm:col-span-1 whitespace-nowrap"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setMessage('Copied');
                  } catch {
                    setMessage('Select and copy the link above.');
                  }
                }}
              >
                Copy link
              </Button>
              <Button
                variant="whatsapp"
                size="sm"
                className="whitespace-nowrap"
                onClick={() => window.open('https://wa.me/?text=' + encodeURIComponent(link), '_blank', 'noopener,noreferrer')}
              >
                WhatsApp
              </Button>
              <Button variant="outline" size="sm" className="whitespace-nowrap" onClick={download}>
                Download QR
              </Button>
            </TwoActions></div>
            <p role="status" className="text-xs text-dark-muted empty:hidden">{message}</p>
          </>
        ) : (
          <p>No live trips available.</p>
        )}
      </div>
    </div>
  );
}
/** Credit and handler pickers on a card: same menu as the Enquiries table, saves as soon as a person is picked. */
function InlineAssign({ r, hub, refresh }: { r: Credit; hub: Hub; refresh: () => void }) {
  const team = hub.team.filter((t) => t.enabled);
  const tag = 'text-2xs font-button font-bold text-dark-muted uppercase tracking-wide';
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-5">
      <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
        <span className={tag}>Credit to</span>
        <div className={fillPicker}><RolePicker r={r} kind="credit" hub={hub} team={team} refresh={refresh} /></div>
      </div>
      <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
        <span className={tag}>Handled by</span>
        <div className={fillPicker}><RolePicker r={r} kind="handler" hub={hub} team={team} refresh={refresh} /></div>
      </div>
    </div>
  );
}
const TODO = 'To do';
const rowCard = 'bg-white text-dark shadow-card rounded-lg px-4 py-3 text-sm';
const heading = 'text-sm font-semibold text-dark';
type NameOf = (id: string) => string;
type View = { query: string; tripFilter: string; stateFilter: string; handlerFilter: string; quick: string; page: number };
const EMPTY_VIEW: View = { query: '', tripFilter: '', stateFilter: '', handlerFilter: '', quick: '', page: 1 };
// A salesperson can ask for credit on a customer with no credit yet, a trip, no pending claim and a direct origin.
const canAskCredit = (r: Credit) =>
  r.state === 'Uncredited' && !!r.trip_id && r.decision !== 'Pending' && !['Referral', 'Duplicate withheld', 'Waitlist'].includes(r.origin);

/** A salesperson asks for credit on an uncredited customer, same claim (and same admin approval) as in Log Call Outcome. */
function AskCredit({ r, refresh }: { r: Credit; refresh: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try {
      await claimEnquiry(r.id, { source, note });
      toast.success('Claim sent to the admin for approval.');
      setOpen(false);
      refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!open)
    return (
      <button type="button" className={primary + ' gap-1.5'} onClick={() => setOpen(true)}>
        <Handshake size={16} weight="bold" aria-hidden="true" /> Ask for credit
      </button>
    );
  return (
    <form
      className="w-full space-y-3 rounded-lg border-2 border-primary/30 bg-primary/5 p-3 sm:p-4"
      onSubmit={(e) => { e.preventDefault(); void send(); }}
    >
      <div>
        <p className="font-display font-bold text-dark">Did you bring {r.full_name}?</p>
        <p className="text-xs text-dark-muted">Tell us how they reached you. An admin will review it and you will be notified.</p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <AppSelect className={field + ' w-full'} aria-label="How did they reach you" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="">How did they reach you?</option>
          {CLAIM_SOURCES.map((v) => <option key={v}>{v}</option>)}
        </AppSelect>
        <input
          className={field + ' w-full'}
          maxLength={200}
          aria-label="Note"
          placeholder={source === 'Other' ? 'Describe how (required)' : 'Note'}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <div className="flex justify-end gap-2 max-sm:[&>button]:flex-1">
        <button type="button" className={action} onClick={() => setOpen(false)}>Cancel</button>
        <button disabled={busy || !claimInputOk(source, note)} className={primary}>
          {busy ? 'Sending…' : 'Send for approval'}
        </button>
      </div>
    </form>
  );
}

/** One booking, kept to a few lines. Everything else sits behind "Manage". */
function RecordRow({
  r,
  hub,
  name,
  refresh,
  startOpen = false,
  flat = false,
}: {
  r: Credit;
  hub: Hub;
  name: NameOf;
  refresh: () => void;
  startOpen?: boolean;
  /** Render as a divided row inside a list card instead of its own floating card. */
  flat?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const manage = hub.admin && !r.paid && r.state !== 'Excluded';
  // Salespeople only get Details when there are finance figures to show; the history lives on the enquiry's Activity Timeline.
  const hasDetails = !!r.finance || (hub.admin && !!r.events?.length);
  const canAsk = !hub.admin && canAskCredit(r);
  const askNow = canAsk && r.fully_paid;
  const waitingForPayment = canAsk && !r.fully_paid;
  const label = r.state === 'Uncredited' ? 'No credit yet' : r.state;
  const pill = 'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md bg-background-warm px-2 text-xs text-dark-muted';
  const pills = (
  <div className={flat ? 'contents' : 'flex flex-wrap gap-1.5'}>
    {manage ? null : (
      <>
        <span className={pill} title="Who earns referral commission">Credit: <strong className="text-dark">{r.seller ? name(r.seller) : 'None'}</strong></span>
    <span className={pill} title="Who is following up with this customer">Handler: <strong className="text-dark">{r.handler ? name(r.handler) : 'Team queue'}</strong></span>
      </>
    )}
    <span className={pill} title="How this customer came in">Source: <strong className="text-dark">{r.origin}</strong></span>
    {r.fully_paid
      ? <span className={pill + ' !bg-success-bg !text-success-fg font-semibold'}><CheckCircle size={13} weight="fill" aria-hidden="true" /> Fully paid</span>
      : !!r.trip_id && <span className={pill + ' !bg-warning-bg !text-warning-fg font-semibold'}><Clock size={13} weight="fill" aria-hidden="true" /> Payment pending</span>}
  </div>
  );
  const notes = (
    <>
      {r.claimant && (
        <p className="rounded-md bg-background-warm px-3 py-2 text-xs break-words">
          Claim {r.decision?.toLowerCase()} · {name(r.claimant)} · {r.claim}
        </p>
      )}
      {r.settled && (
        <p className="rounded-md bg-success-bg px-3 py-2 text-xs text-success-fg break-words">
          Paid on {new Date(r.settled).toLocaleDateString('en-IN')} · {r.reference}
        </p>
      )}
    </>
  );
  const expanded = (
    <>
      {open && (
        <div className="space-y-3">
          {r.finance && <FinanceLine f={r.finance} />}
          {hub.admin && !!r.creator && (
            <p className="text-xs text-dark-muted break-all">
              Added by {name(r.creator)}
            </p>
          )}
          {hub.admin && !!r.events?.length && (
            <Disclosure className="text-xs [&>button]:!min-h-9 [&>button]:!py-1 [&>button]:!text-xs" title={<>History ({r.events?.length})</>}>
              {r.events.map((v, i) => (
                <p className="mt-2 break-words" key={i}>
                  {new Date(v.happened).toLocaleString('en-IN')} ·{' '}
                  {v.action === 'Take handler'
                    ? `${name(v.actor)} started handling this enquiry`
                    : `${v.action} · ${name(v.actor)} → ${name(v.target)} · ${v.note}`}
                </p>
              ))}
            </Disclosure>
          )}
        </div>
      )}
    </>
  );
  if (flat) {
    // Compact list row: name and toggle, one line of equal-height chips, then the two pickers.
    return (
      <article className={'px-3 sm:px-5 py-2.5 text-sm text-dark border-t border-background-warm first:border-t-0 space-y-2' + (askNow ? ' border-l-4 border-l-primary' : '')}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link className="font-display font-bold text-primary hover:underline" to={'/admin/enquiries/' + r.id}>
              {r.full_name}
              {r.group_size ? <span className="font-normal text-dark-muted text-xs"> · Seat {r.group_seq} of {r.group_size}</span> : null}
            </Link>
            <p className="text-xs text-dark-muted break-words">
              {r.trip_title} · <span className="font-mono">{r.booking_id || 'Enquiry'}</span>
            </p>
          </div>
          {hasDetails && (
            <button
              type="button"
              aria-expanded={open}
              aria-label={open ? 'Hide details' : 'Show details'}
              title={open ? 'Hide details' : 'Show details'}
              onClick={() => setOpen(!open)}
              className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-md bg-background-warm text-dark outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary"
            >
              <CaretDown size={14} className={open ? 'rotate-180' : ''} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={stateChip(r.state) + ' h-6'}>{label}</span>
          {shows(r) && <strong className="tabular-nums">{money(r.amount)}</strong>}
          {pills}
        </div>
        {manage && <InlineAssign r={r} hub={hub} refresh={refresh} />}
        {askNow && <AskCredit r={r} refresh={refresh} />}
        {notes}
        {expanded}
      </article>
    );
  }
  return (
    <article className={(flat ? 'px-4 sm:px-5 py-3 text-sm text-dark border-t border-background-warm' : rowCard) + ' space-y-3' + (askNow ? ' border-l-4 border-l-primary' : '')}>
      <div className="flex items-start gap-3">
        <span className="shrink-0 w-10 h-10 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center font-display font-bold" aria-hidden="true">
          {(r.full_name || '?').trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <Link className="font-display font-bold text-base text-primary hover:underline" to={'/admin/enquiries/' + r.id}>
              {r.full_name}
              {r.group_size ? <span className="font-normal text-dark-muted text-sm"> · Seat {r.group_seq} of {r.group_size}</span> : null}
            </Link>
            <div className="flex items-center gap-2">
              <span className={stateChip(r.state)}>{label}</span>
              {shows(r) && <strong className="tabular-nums">{money(r.amount)}</strong>}
            </div>
          </div>
          <p className="text-xs text-dark-muted break-words">
            {r.trip_title} · <span className="font-mono">{r.booking_id || 'Enquiry'}</span>
          </p>
        </div>
      </div>

      {pills}

      {manage && <InlineAssign r={r} hub={hub} refresh={refresh} />}

      {notes}
      {waitingForPayment && (
        <p className="flex items-center gap-1.5 rounded-md bg-background-warm px-3 py-2 text-xs text-dark-muted">
          <Clock size={14} className="shrink-0" aria-hidden="true" /> {CLAIM_AFTER_PAYMENT_HINT}
        </p>
      )}

      {(askNow || hasDetails) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-background-warm pt-3">
          {askNow
            ? <p className="text-xs text-dark-muted flex-1 min-w-[12rem]">This traveller has paid in full. If you brought them, ask for your credit.</p>
            : <span />}
          <div className="flex flex-wrap items-center gap-2">
            {askNow && <AskCredit r={r} refresh={refresh} />}
            {hasDetails && (
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className={action + ' gap-1'}
              >
                {open ? 'Hide' : 'Details'}
                <CaretDown size={14} className={open ? 'rotate-180' : ''} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
      {expanded}
    </article>
  );
}

type ClaimContext = {
  phone: string | null;
  email: string | null;
  journey_stage: string | null;
  status: string | null;
  enquired: string;
  total_amount: number | null;
  amount_paid: number;
  origin: string | null;
  claimed_at: string | null;
  claimant_approved: number;
  claimant_rejected: number;
  same_contact_credited: boolean;
  same_contact_other_bookings: number;
  activity: { action: string; details: string | null; at: string }[];
};
const STAGE_LABEL: Record<string, string> = {
  new_enquiry: 'New enquiry',
  contacted: 'Contacted',
  advance_paid: 'Advance paid',
  confirmed: 'Confirmed',
  balance_pending: 'Balance pending',
  fully_paid: 'Fully paid',
  checked_in: 'Checked in',
};
const when = (d: string) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Everything an admin wants to know before approving, loaded when the claim card opens. */
function ClaimFacts({ r, name }: { r: Credit; name: NameOf }) {
  const [ctx, setCtx] = useState<ClaimContext | null>();
  useEffect(() => {
    let active = true;
    supabase.rpc('claim_review_context', { p_id: r.id }).then(({ data, error }) => {
      if (active) setCtx(error ? null : (data as ClaimContext));
    });
    return () => { active = false; };
  }, [r.id]);
  if (ctx === undefined) return <p className="text-xs text-dark-muted">Loading details…</p>;
  if (ctx === null) return null;
  const rows: [string, string][] = [
    ['Traveller stage', (STAGE_LABEL[ctx.journey_stage ?? ''] ?? ctx.journey_stage ?? '—') + (ctx.amount_paid > 0 ? ' · paid ' + money(ctx.amount_paid) + (ctx.total_amount ? ' of ' + money(ctx.total_amount) : '') : ' · nothing paid yet')],
    ['Contact', [ctx.phone, ctx.email].filter((v) => v && !v.endsWith('@ulaa.local')).join(' · ') || '—'],
    ['Enquiry came in', when(ctx.enquired) + ' · ' + (ctx.origin === 'Direct' ? 'no referral code used' : ctx.origin ?? '—')],
    ['Claim sent', ctx.claimed_at ? when(ctx.claimed_at) : '—'],
    [name(r.claimant) + "'s record", ctx.claimant_approved + ' approved · ' + ctx.claimant_rejected + ' rejected before'],
  ];
  return (
    <div className="space-y-2 text-xs">
      {(ctx.same_contact_credited || ctx.same_contact_other_bookings > 0) && (
        <p className="rounded-md bg-warning-bg px-2 py-1.5 text-warning-fg">
          {ctx.same_contact_credited
            ? 'Another booking for this same contact on this trip is already credited to a salesperson. Approving will be refused.'
            : `This contact has ${ctx.same_contact_other_bookings} other booking${ctx.same_contact_other_bookings === 1 ? '' : 's'} on this trip. Check it is not a duplicate.`}
        </p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-dark-muted">{k}</dt>
            <dd className="break-words text-dark">{v}</dd>
          </div>
        ))}
      </dl>
      {!!ctx.activity.length && (
        <Disclosure title={<>What the team did on this enquiry</>}>
          {ctx.activity.map((a, i) => (
            <p className="mt-1.5 break-words" key={i}>
              {when(a.at)} · {a.action}{a.details ? ' · ' + a.details : ''}
            </p>
          ))}
        </Disclosure>
      )}
    </div>
  );
}

/** A pending referral claim: read the evidence, approve or reject. */
function ClaimCard({
  r,
  name,
  refresh,
}: {
  r: Credit;
  name: NameOf;
  refresh: () => void;
}) {
  const confirm = useConfirm();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  async function decide(choice: 'Approve' | 'Reject') {
    const text = note.trim() || (choice === 'Approve' ? 'Approved after review' : '');
    if (text.length < 3) {
      setError('Add a short reason to reject this claim.');
      return;
    }
    if (
      choice === 'Approve' &&
      !(await confirm({
        message: `Give ${name(r.claimant)} referral credit for ${r.full_name}?`,
        confirmLabel: 'Approve',
      }))
    )
      return;
    setBusy(choice);
    setError('');
    const result = await supabase.rpc('sales_action', {
      p_id: r.id,
      p_action: choice,
      p_note: text,
      p_user: null,
    });
    setBusy('');
    if (result.error) setError(result.error.message);
    else refresh();
  }
  return (
    <article className={rowCard + ' space-y-2 border-l-4 border-warning-border'}>
      <p>
        <strong>{name(r.claimant)}</strong> says they brought{' '}
        <Link
          className="font-semibold text-primary hover:underline"
          to={'/admin/enquiries/' + r.id}
        >
          {r.full_name}
        </Link>
      </p>
      <p className="text-xs text-dark-muted break-words">
        {r.trip_title} · {r.booking_id || 'Enquiry'} · Handler{' '}
        {r.handler ? name(r.handler) : 'team queue'}
      </p>
      <p className="rounded-md bg-background-warm p-2 break-words">
        <span className="text-xs text-dark-muted">Their evidence: </span>
        {r.claim}
      </p>
      <ClaimFacts r={r} name={name} />
      <div className="flex flex-wrap items-center gap-2">
        <input
          className={field + ' flex-auto'}
          aria-label="Note for this decision"
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (needed to reject)"
        />
        <button
          type="button"
          className={primary}
          disabled={!!busy}
          onClick={() => void decide('Approve')}
        >
          {busy === 'Approve' ? 'Saving…' : 'Approve'}
        </button>
        <button
          type="button"
          className={outlineBtn}
          disabled={!!busy}
          onClick={() => void decide('Reject')}
        >
          {busy === 'Reject' ? 'Saving…' : 'Reject'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-danger-fg">
          {error}
        </p>
      )}
    </article>
  );
}

/** Everything ready to pay one salesperson: one transfer, one reference. */
function PayoutGroup({
  person,
  rows,
  refresh,
}: {
  person: string;
  rows: Credit[];
  refresh: () => void;
}) {
  const confirm = useConfirm();
  const toast = useToast();
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  async function payAll() {
    const ref = reference.trim();
    if (ref.length < 3) {
      toast.error('Enter the payout reference, such as the bank or UPI transaction ID.');
      return;
    }
    if (
      !(await confirm({
        message: `Mark ${money(total)} as paid to ${person} for ${rows.length} ${rows.length === 1 ? 'traveller' : 'travellers'}? Confirm you have already sent the money. This locks the records.`,
        confirmLabel: 'Mark paid',
      }))
    )
      return;
    setBusy(true);
    let done = 0;
    for (const r of rows) {
      const { error } = await supabase.rpc('sales_action', {
        p_id: r.id,
        p_action: 'Settle',
        p_note: ref,
        p_user: null,
      });
      if (error) {
        toast.error(`${r.full_name}: ${error.message}${done ? ` (${done} of ${rows.length} marked paid)` : ''}`);
        break;
      }
      done += 1;
    }
    setBusy(false);
    if (done === rows.length) toast.success(`Marked ${money(total)} paid to ${person}.`);
    if (done) refresh();
  }
  return (
    <article className={rowCard + ' space-y-3'}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-semibold text-base">{person}</p>
          <p className="text-xs text-dark-muted">
            {rows.length} {rows.length === 1 ? 'traveller' : 'travellers'}
          </p>
        </div>
        <strong className="text-lg tabular-nums">{money(total)}</strong>
      </div>
      <ul className="divide-y divide-background-warm text-xs">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap justify-between gap-x-3 py-1.5">
            <span className="min-w-0 break-words">
              <Link
                className="font-semibold text-primary hover:underline"
                to={'/admin/enquiries/' + r.id}
              >
                {r.full_name}
              </Link>{' '}
              <span className="text-dark-muted">· {r.trip_title}</span>
            </span>
            <span className="tabular-nums">{money(r.amount)}</span>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void payAll();
        }}
      >
        <input
          className={field + ' flex-auto'}
          aria-label={`Payout reference for ${person}`}
          maxLength={500}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder="Payout reference (transaction ID)"
        />
        <button className={primary} disabled={busy}>
          {busy ? 'Saving…' : `Mark ${money(total)} paid`}
        </button>
      </form>
    </article>
  );
}

interface Workload {
  user_id: string;
  trip_id: string;
  trip_title: string | null;
  handled_open: number;
  referred: number;
}
type Go = (
  tab: string,
  opts?: { seller?: string; handler?: string; state?: string },
) => void;

function Stat({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string | number;
  onClick?: () => void;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-dark-muted">{label}</p>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="font-semibold tabular-nums text-primary hover:underline outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center min-h-[44px] sm:min-h-[36px] rounded-md"
        >
          {value}
        </button>
      ) : (
        <p className="font-semibold tabular-nums">{value}</p>
      )}
    </div>
  );
}

/** Every salesperson side by side: workload, credit, money and last activity. */
function Team({
  hub,
  over,
  seen,
  work,
  go,
}: {
  hub: Hub;
  over: Set<string>;
  seen: Record<string, string>;
  work: Record<string, Workload[]>;
  go: Go;
}) {
  const all = hub.rows;
  const live = (r: Credit) =>
    !over.has(r.trip_id) && r.state !== 'Paid' && r.state !== 'Excluded';
  const unassigned = all.filter((r) => !r.handler && live(r)).length;
  const total = (list: Credit[]) =>
    money(list.reduce((a, r) => a + (r.amount || 0), 0));
  const people = hub.team
    .filter(
      (t) =>
        t.enabled ||
        all.some((r) => r.handler === t.user_id || r.seller === t.user_id),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <button
        type="button"
        onClick={() => go('Customers', { handler: 'none', seller: '' })}
        disabled={!unassigned}
        className={
          card +
          ' !space-y-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 w-full text-left border-2 ' +
          (unassigned ? 'border-warning-border hover:border-primary/40' : 'border-transparent')
        }
      >
        <span className="font-semibold">
          {unassigned
            ? `${unassigned} open ${unassigned === 1 ? 'enquiry has' : 'enquiries have'} no handler`
            : 'Every open enquiry has a handler'}
        </span>
        {!!unassigned && (
          <span className="block text-xs text-dark-muted">
            Nobody is following these up yet. Tap to see them and assign someone.
          </span>
        )}
      </button>
      {people.length === 0 && (
        <p className={card}>
          No salespeople yet.{' '}
          <Link className="text-primary" to="/admin/salespeople">
            Add a salesperson
          </Link>
        </p>
      )}
      {people.map((t) => {
        const mine = all.filter((r) => r.handler === t.user_id && live(r));
        const credited = all.filter((r) => r.seller === t.user_id && r.state !== 'Excluded');
        const claims = all.filter(
          (r) => r.claimant === t.user_id && r.decision === 'Pending',
        );
        const trips = (work[t.user_id] ?? []).filter((w) => w.handled_open > 0 || w.referred > 0);
        const last = seen[t.user_id];
        return (
          <article
            key={t.user_id}
            className={rowCard + ' space-y-3' + (t.enabled ? '' : ' opacity-70')}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="font-semibold text-base">
                {t.name}
                {!t.enabled && (
                  <span className={chipBase + 'ml-2 bg-background-warm text-dark-muted'}>
                    Inactive
                  </span>
                )}
              </p>
              <p className="text-xs text-dark-muted">
                {last
                  ? `Last active ${formatDate(last, { month: 'short' })}, ${formatTime(last)}`
                  : 'No activity yet'}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <Stat
                label="Handling now"
                value={mine.length}
                onClick={mine.length ? () => go('Customers', { handler: t.user_id, seller: '' }) : undefined}
              />
              <Stat
                label="Credited"
                value={credited.length}
                onClick={credited.length ? () => go('Earnings', { seller: t.user_id }) : undefined}
              />
              <Stat
                label="Claims waiting"
                value={claims.length}
                onClick={claims.length ? () => go(TODO, { seller: t.user_id }) : undefined}
              />
              <Stat label="Estimated" value={total(credited.filter((r) => r.state === 'Estimate'))} />
              <Stat
                label="Ready to pay"
                value={total(credited.filter((r) => r.state === 'Ready'))}
                onClick={credited.some((r) => r.state === 'Ready') ? () => go(TODO, { seller: t.user_id }) : undefined}
              />
              <Stat
                label="Paid"
                value={total(credited.filter((r) => r.state === 'Paid'))}
                onClick={credited.some((r) => r.state === 'Paid') ? () => go('Paid', { seller: t.user_id }) : undefined}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {trips.length === 0 ? (
                <span className="text-dark-muted">Not working on any trip yet.</span>
              ) : (
                <>
                  <span className="font-medium text-dark-muted">Working on</span>
                  {trips.slice(0, 4).map((w) => (
                    <Link
                      key={w.trip_id}
                      to={`/admin/enquiries?trip=${w.trip_id}`}
                      className="inline-flex items-center gap-1 rounded-md bg-background-warm px-2 py-0.5 font-button font-semibold hover:bg-primary/10"
                    >
                      <span className="truncate max-w-[14rem]">{w.trip_title ?? 'Trip'}</span>
                      <span className="tabular-nums text-primary">{w.handled_open} open</span>
                    </Link>
                  ))}
                  {trips.length > 4 && (
                    <Link className="text-primary hover:underline" to="/admin/salespeople">
                      +{trips.length - 4} more
                    </Link>
                  )}
                </>
              )}
            </div>
          </article>
        );
      })}
    </>
  );
}

/** The admin's starting point: only what needs a decision or a payment. */
function Todo({
  pending,
  ready,
  estimated,
  name,
  refresh,
}: {
  pending: Credit[];
  ready: Credit[];
  estimated: string;
  name: NameOf;
  refresh: () => void;
}) {
  const bySeller = new Map<string, Credit[]>();
  for (const r of ready) bySeller.set(r.seller, [...(bySeller.get(r.seller) ?? []), r]);
  if (!pending.length && !ready.length)
    return (
      <div className={card}>
        <p className="font-semibold text-base">All caught up</p>
        <p className="text-dark-muted">
          No claims to review and nothing ready to pay. {estimated} is estimated and becomes payable
          once the trip is finalised in Trip Finance and the traveller has attended.
        </p>
        <Link to="/admin/trip-finance" className={action}>
          Open Trip Finance
        </Link>
      </div>
    );
  return (
    <>
      {pending.length > 0 && (
        <section aria-label="Claims to review" className="space-y-2">
          <h2 className={heading}>Claims to review · {pending.length}</h2>
          {pending.map((r) => (
            <ClaimCard key={r.id} r={r} name={name} refresh={refresh} />
          ))}
        </section>
      )}
      {ready.length > 0 && (
        <section aria-label="Ready to pay" className="space-y-2">
          <h2 className={heading}>
            Ready to pay · {money(ready.reduce((a, r) => a + r.amount, 0))}
          </h2>
          {[...bySeller].map(([id, rs]) => (
            <PayoutGroup key={id} person={name(id)} rows={rs} refresh={refresh} />
          ))}
        </section>
      )}
    </>
  );
}

export default function Referrals() {
  const [params, setParams] = useSearchParams();
  const customer = params.get('customer');
  const [hub, setHub] = useState<Hub>();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  // Remembered for this browser tab: the open tab, the salesperson filter, and each tab's own filters and page.
  const [seller, setSeller] = usePersistedState('ulaa:admin-referrals:seller', '');
  const [picked, setPicked] = usePersistedState<string | null>('ulaa:admin-referrals:tab', null);
  const [views, setViews] = usePersistedState<Record<string, View>>('ulaa:admin-referrals:views', {});
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [work, setWork] = useState<Record<string, Workload[]>>({});
  const [pageSize] = useAdminPageSize('referrals');
  // Trips that are over. Their bookings stay under Earnings and Paid
  // (commission is settled after the trip) but are left out of Customers.
  const [over, setOver] = useState<Set<string>>(new Set());
  useEffect(() => {
    // Before add_completed_trip_ids.sql has been run, nothing is hidden.
    void supabase.rpc('completed_trip_ids').then(({ data, error }) => {
      if (!error && Array.isArray(data)) setOver(new Set(data as string[]));
    });
  }, [version]);
  useEffect(() => {
    // Both are admin-only reports; if they are missing or refused, the Team view still works without them.
    void supabase.rpc('admin_salesperson_last_active').then(({ data, error }) => {
      if (error || !Array.isArray(data)) return;
      setSeen(
        Object.fromEntries(
          (data as { user_id: string; last_active: string | null }[]).flatMap((r) =>
            r.last_active ? [[r.user_id, r.last_active]] : [],
          ),
        ),
      );
    });
    void supabase.rpc('admin_salesperson_workload').then(({ data, error }) => {
      if (error || !Array.isArray(data)) return;
      const byPerson: Record<string, Workload[]> = {};
      for (const w of data as Workload[]) (byPerson[w.user_id] ??= []).push(w);
      setWork(byPerson);
    });
  }, [version]);
  // New claims, decisions, payments and enquiries show up without pressing Refresh: the shared
  // live feed (Admin, Sales and customers' bookings), the bell's referral event, tab focus and a
  // safety-net timer all re-read quietly.
  const reloadQuietly = useCallback(() => setVersion((v) => v + 1), []);
  useLiveRefresh(['referrals', 'enquiries', 'payments', 'salespeople', 'waitlist'], reloadQuietly, { pollMs: 60000 });
  useEffect(() => {
    window.addEventListener(REFERRAL_UPDATE_EVENT, reloadQuietly);
    return () => window.removeEventListener(REFERRAL_UPDATE_EVENT, reloadQuietly);
  }, [reloadQuietly]);
  useEffect(() => {
    let active = true;
    supabase.rpc('sales_hub').then(({ data, error }) => {
      if (!active) return;
      if (error) setError(error.message);
      else setHub(data);
    });
    return () => {
      active = false;
    };
  }, [version]);
  // Reload quietly: the list stays on screen, so filters, page and scroll position are kept.
  const refresh = useCallback(() => {
    setError('');
    setVersion((v) => v + 1);
  }, []);
  function name(id: string) {
    return (
      hub?.team.find((t) => t.user_id === id)?.name ||
      (id && id === hub?.me ? 'You' : id ? 'Another login' : '—')
    );
  }
  const admin = !!hub?.admin;
  const rows = (hub?.rows ?? []).filter(
    (r) =>
      !seller ||
      r.seller === seller ||
      (r.claimant === seller && r.decision === 'Pending'),
  );
  const credited = rows.filter(
    (r) => r.seller && (hub?.admin || r.seller === hub?.me),
  );
  const claims = rows.filter((r) => r.claimant);
  const pending = claims.filter((r) => r.decision === 'Pending');
  const ready = credited.filter((r) => r.state === 'Ready');
  const paid = credited.filter((r) => r.state === 'Paid');
  const estimates = credited.filter((r) => r.state === 'Estimate');
  // Fully paid seats with no trip figures yet: counted for the salesperson, with no amount guessed.
  const awaitingTrip = credited.filter((r) => r.state === 'Awaiting finance').length;
  const sum = (list: Credit[]) => money(list.reduce((a, r) => a + r.amount, 0));
  const customers = rows.filter((r) => !over.has(r.trip_id));
  // Admins start on what needs doing; a salesperson keeps the full set of tabs.
  const groups: Record<string, Credit[]> = admin
    ? { [TODO]: [...pending, ...ready], Customers: customers, Earnings: credited, Paid: paid }
    : { Customers: customers, Claims: claims, Earnings: credited, Payable: ready, Paid: paid };
  const tabs = admin ? [TODO, 'Team', 'Customers', 'Earnings', 'Paid'] : Object.keys(groups);
  const tab = customer
    ? 'Customers'
    : picked && [...tabs, 'Share links'].includes(picked)
      ? picked
      : admin
        ? TODO
        : 'Customers';
  const view: View = { ...EMPTY_VIEW, ...views[tab] };
  const { query, tripFilter, stateFilter, handlerFilter, quick, page } = view;
  const patch = (p: Partial<View>) =>
    setViews((v) => ({ ...v, [tab]: { ...EMPTY_VIEW, ...v[tab], ...p } }));
  const setQuery = (v: string) => patch({ query: v });
  const setTripFilter = (v: string) => patch({ tripFilter: v });
  const setStateFilter = (v: string) => patch({ stateFilter: v });
  const setHandlerFilter = (v: string) => patch({ handlerFilter: v });
  const setQuick = (v: string) => patch({ quick: v, page: 1 });
  const setPage = (v: number) => patch({ page: v });
  // Clicking a tab brings back what that tab had. A link with a specific view (from Team or a summary card) starts it fresh.
  const openTab: Go = (next, o = {}) => {
    setPicked(next);
    setParams({});
    if (Object.keys(o).length) {
      setViews((v) => ({ ...v, [next]: { ...EMPTY_VIEW, stateFilter: o.state ?? '', handlerFilter: o.handler ?? '' } }));
      if (o.seller !== undefined) setSeller(o.seller);
      if (next === 'Customers') window.sessionStorage.removeItem(CUSTOMERS_UI_KEY);
    }
  };
  // A link to one customer (from a claim alert) still opens it, whatever its trip.
  const base = customer && tab === 'Customers' ? rows : (groups[tab] ?? []);
  const deferredQuery = useDeferredValue(query);
  const needle = deferredQuery.trim().toLowerCase();
  const list = base.filter((r) =>
    customer
      ? r.id === customer
      : (!tripFilter || r.trip_id === tripFilter) &&
        (!stateFilter || r.state === stateFilter) &&
        (!quick || (quick === 'ask' ? canAskCredit(r) && r.fully_paid : quick === 'pending' ? !!r.trip_id && !r.fully_paid : r.fully_paid)) &&
        (!handlerFilter ||
          ((handlerFilter === 'none' ? !r.handler : r.handler === handlerFilter) &&
            r.state !== 'Paid' &&
            r.state !== 'Excluded')) &&
        [r.full_name, r.trip_title, r.booking_id, name(r.seller), r.state]
          .join(' ')
          .toLowerCase()
          .includes(needle),
  );
  const tripOptions = [
    ...new Map(base.map((r) => [r.trip_id, r.trip_title] as const)).entries(),
  ].sort((a, b) => (a[1] || '').localeCompare(b[1] || ''));
  const stateOptions = [...new Set(base.map((r) => r.state))].sort();
  const tabLabel = (t: string) =>
    t === 'Team'
      ? (hub?.team.filter((p) => p.enabled).length ?? 0)
      : t === 'Claims'
        ? pending.length
        : (groups[t]?.length ?? 0);
  const summary = [
    {
      label: 'Claims to review',
      value: pending.length,
      icon: ClipboardText,
      hint: pending.length ? 'Waiting for a decision' : 'All caught up',
      hot: pending.length > 0,
      onClick: () => openTab(admin ? TODO : 'Claims'),
    },
    {
      label: 'Ready to pay',
      value: sum(ready),
      icon: Wallet,
      hint: `${ready.length} ${ready.length === 1 ? 'traveller' : 'travellers'}`,
      hot: ready.length > 0,
      onClick: () => openTab(admin ? TODO : 'Payable'),
    },
    {
      label: 'Estimated',
      value: sum(estimates),
      icon: HourglassMedium,
      hint: 'Waiting for final figures',
      onClick: () => openTab('Earnings', { state: 'Estimate' }),
    },
    {
      label: 'Paid so far',
      value: sum(paid),
      icon: CheckCircle,
      hint: `${paid.length} ${paid.length === 1 ? 'traveller' : 'travellers'}`,
      onClick: () => openTab('Paid'),
    },
  ] as const;
  // Same header strip as the Daily Desk: a quiet date line on the left, controls on the right.
  const utilBtn =
    'inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border-2 border-background-warm bg-white text-dark hover:border-primary/40 hover:text-primary font-button font-semibold text-xs whitespace-nowrap transition-colors';
  // Page controls (How it works, Refresh, admin extras). `leading` is the tab bar, so everything sits on one row.
  const toolbar = (leading?: ReactNode) => (
    <DeskStrip
      caption={leading}
      guide={<CommissionGuide admin={!!hub?.admin} />}
      onRefresh={refresh}
    >
      {hub?.admin && (
        <>
          <div className={'min-w-0 flex-1 sm:w-52 sm:flex-none ' + compactFields}>
          <AppSelect
            className={field + ' w-full'}
            aria-label="Filter salesperson"
            value={seller}
            onChange={(e) => {
              setSeller(e.target.value);
              setParams({});
            }}
          >
            <option value="">All salespeople</option>
            {hub.team.map((t) => (
              <option key={t.user_id} value={t.user_id}>
                {t.name}
                {!t.enabled ? ' · inactive' : ''}
              </option>
            ))}
          </AppSelect>
          </div>
          <Link to="/admin/trip-finance" className={utilBtn}>
            Trip Finance
          </Link>
        </>
      )}
    </DeskStrip>
  );
  return (
    <AdminLayout
      title={hub?.admin ? 'Referral Payouts' : 'My Earnings'}
      subtitle={
        hub?.admin
          ? 'Review referral claims and pay commission'
          : 'Referral credit, trip profit and commission'
      }
    >
      <div className="space-y-3 sm:space-y-4">
        {error || !hub ? toolbar() : null}
        {error ? (
          <p role="alert">{error}</p>
        ) : !hub ? (
          <p>Loading referrals…</p>
        ) : (
          <>
            <KpiCards cards={summary} columns={4} />
            <KpiCarousel cards={summary} />
            {toolbar(
              <SegTabs
                active={tab}
                onSelect={openTab}
                items={[
                  ...tabs.map((t) => ({ key: t, label: <>{t} {tabLabel(t)}</> })),
                  { key: 'Share links', label: 'Share links' },
                ]}
              />,
            )}
            {tab === 'Share links' ? (
              <Links hub={hub} />
            ) : tab === 'Team' && admin ? (
              <Team hub={hub} over={over} seen={seen} work={work} go={openTab} />
            ) : tab === 'Customers' && admin && !customer ? (
              <ReferralCustomers
                hub={hub}
                over={over}
                seller={seller}
                handler={handlerFilter}
                setHandler={setHandlerFilter}
                refresh={refresh}
              />
            ) : tab === TODO && admin ? (
              <Todo
                pending={pending}
                ready={ready}
                estimated={sum(estimates)}
                name={name}
                refresh={refresh}
              />
            ) : (
              <>
                {!admin && tab === 'Earnings' && awaitingTrip > 0 && (
                  <p className="rounded-md bg-background-warm px-3 py-2 text-sm text-dark">
                    <strong>{awaitingTrip} fully paid {awaitingTrip === 1 ? 'seat' : 'seats'}</strong> through you. Your commission is calculated after the trip.
                  </p>
                )}
                {customer && (
                  <button type="button" className={action + ' !min-h-9 !py-1 !text-xs'} onClick={() => setParams({})}>
                    <ArrowLeft size={14} aria-hidden="true" /> Show all customers
                  </button>
                )}
                {(() => {
                  const { pageItems, totalPages, safePage, rangeStart, rangeEnd } = paginate(list, page, pageSize);
                  // Trip and Handler sit behind the Filters button; status shows as quick views (only when there is more than one).
                  const tripName = (id: string) => tripOptions.find(([i]) => i === id)?.[1] || 'Trip';
                  const states = stateOptions.includes(stateFilter) || !stateFilter ? stateOptions : [...stateOptions, stateFilter];
                  const tags = [
                    ...(tripFilter ? [{ key: 'trip', text: `Trip: ${tripName(tripFilter)}`, clear: () => patch({ tripFilter: '', page: 1 }) }] : []),
                    ...(admin && handlerFilter
                      ? [{ key: 'handler', text: `Handler: ${handlerFilter === 'none' ? 'Nobody' : name(handlerFilter)}`, clear: () => patch({ handlerFilter: '', page: 1 }) }]
                      : []),
                  ];
                  const clearAll = () => patch({ tripFilter: '', stateFilter: '', handlerFilter: '', quick: '', page: 1 });
                  const filtersButton =
                    tripOptions.length > 1 || admin ? (
                      <FiltersButton count={tags.length}>
                        {tripOptions.length > 1 && (
                          <label className="block space-y-1">
                            <span className="text-xs text-dark-muted">Trip</span>
                            <AppSelect
                              className={field + ' w-full'}
                              aria-label="Trip"
                              value={tripFilter}
                              onChange={(e) => { setTripFilter(e.target.value); setPage(1); }}
                            >
                              <option value="">All trips</option>
                              {tripOptions.map(([id, title]) => (
                                <option key={id} value={id}>
                                  {title || 'Trip'}
                                </option>
                              ))}
                            </AppSelect>
                          </label>
                        )}
                        {admin && (
                          <label className="block space-y-1">
                            <span className="text-xs text-dark-muted">Handler</span>
                            <AppSelect
                              className={field + ' w-full'}
                              aria-label="Handler"
                              value={handlerFilter}
                              onChange={(e) => { setHandlerFilter(e.target.value); setPage(1); }}
                            >
                              <option value="">All handlers</option>
                              <option value="none">Nobody (team queue)</option>
                              {hub.team.map((t) => (
                                <option key={t.user_id} value={t.user_id}>
                                  {t.name}
                                </option>
                              ))}
                            </AppSelect>
                          </label>
                        )}
                      </FiltersButton>
                    ) : undefined;
                  return (
                    <div className="bg-white rounded-lg shadow-card overflow-hidden">
                      {!customer && (
                        <>
                          <TableHeaderBar
                            title={tab}
                            rangeStart={rangeStart}
                            rangeEnd={rangeEnd}
                            total={list.length}
                            itemLabel="records"
                            searchValue={query}
                            onSearchChange={(v) => { setQuery(v); setPage(1); }}
                            searchPlaceholder="Search customer, trip or booking ID"
                            actions={filtersButton}
                            pageSizeKey="referrals"
                          />
                          {tab === 'Customers' && !admin && (
                            <div className="px-4 sm:px-5 pb-3 space-y-2">
                              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick views">
                                {([
                                  ['ask', 'Ready to ask for credit', 'Paid in full, no credit yet: ask for yours', base.filter((r) => canAskCredit(r) && r.fully_paid).length],
                                  ['pending', 'Payment pending', 'Booked but not paid in full', base.filter((r) => !!r.trip_id && !r.fully_paid).length],
                                  ['paid', 'Paid in full', undefined, base.filter((r) => r.fully_paid).length],
                                ] as const).map(([key, text, tip, n]) => (
                                  <Chip key={key} selected={quick === key} count={n} dim={n === 0} title={tip} onClick={() => setQuick(quick === key ? '' : key)}>
                                    {text}
                                  </Chip>
                                ))}
                                {states.map((st) => {
                                  const n = base.filter((r) => r.state === st).length;
                                  return (
                                    <Chip key={st} selected={stateFilter === st} count={n} dim={n === 0} onClick={() => { setStateFilter(stateFilter === st ? '' : st); setPage(1); }}>
                                      {st === 'Uncredited' ? 'No credit yet' : st}
                                    </Chip>
                                  );
                                })}
                              </div>
                              <p className="text-xs text-dark-muted">{CLAIM_AFTER_PAYMENT_HINT}</p>
                            </div>
                          )}
                          {!(tab === 'Customers' && !admin) && states.length > 1 && (
                            <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 pb-3" role="group" aria-label="Quick views">
                              {states.map((st) => {
                                const n = base.filter((r) => r.state === st).length;
                                return (
                                  <Chip
                                    key={st}
                                    selected={stateFilter === st}
                                    count={n}
                                    dim={n === 0}
                                    onClick={() => { setStateFilter(stateFilter === st ? '' : st); setPage(1); }}
                                  >
                                    {st}
                                  </Chip>
                                );
                              })}
                            </div>
                          )}
                          <AppliedTags tags={tags} onClearAll={clearAll} />
                        </>
                      )}
                      {!list.length && (
                        <p className="border-t border-background-warm px-4 py-10 text-center text-sm text-dark-muted">
                          No matching records.{' '}
                          <Link className="text-primary" to="/admin/enquiries">
                            Open enquiries
                          </Link>
                        </p>
                      )}
                      <div aria-live="polite">
                        {pageItems.map((r) => (
                          <RecordRow key={r.id} r={r} hub={hub} name={name} refresh={refresh} startOpen={!!customer} flat />
                        ))}
                      </div>
                      {!customer && totalPages > 1 && (
                        <TablePagination currentPage={safePage} totalPages={totalPages} onPageChange={setPage} />
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
function FinanceLine({ f }: { f: NonNullable<Credit['finance']> }) {
  return (
    <div className="rounded-md bg-background-warm p-3 leading-6">
      <strong>
        {f.final ? 'Final' : 'Estimate'} ·{' '}
        {new Date(f.published).toLocaleDateString('en-IN')}
      </strong>
      <p>
        Revenue {money(f.revenue)} · Costs {money(f.costs)} · Profit{' '}
        {money(f.revenue - f.costs)}
      </p>
      <p>
        {f.seats} booked · {money((f.revenue - f.costs) / f.seats)} per person ·{' '}
        {f.rate}% commission
      </p>
    </div>
  );
}
