import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import AdminLayout from './AdminLayout';
import Disclosure from '../components/ui/Disclosure';
import AppSelect from '../components/ui/AppSelect';
import { supabase } from '../services/supabase';
import { SITE_ORIGIN } from '../constants/site';
import { formatDate, formatTime } from '../utils/utils-index';
import { useConfirm } from '../components/ui/useConfirm';
import { CLAIM_AFTER_PAYMENT_HINT, CLAIM_SOURCES, REFERRAL_UPDATE_EVENT, claimEnquiry, claimInputOk } from './enquiries/ownership';
import { useToast } from '../components/ui/useToast';
import { CaretDown, CheckCircle, Clock, Handshake } from '@phosphor-icons/react';
import {
  action,
  card,
  field,
  money,
  outlineBtn,
  primary,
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
  return (
    <div className={card + ' flex flex-wrap items-center gap-5'}>
      <div className="flex-1 min-w-0 space-y-3">
        <strong className="text-lg">{code}</strong>
        <p>
          Share your trip link or QR code. Customers can also enter this code on
          the enquiry form.
        </p>
        {hub.admin && (
          <AppSelect
            aria-label="Salesperson"
            className={field}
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
            <p className="break-all text-dark-muted">{link}</p>
            <div className="flex flex-wrap gap-2">
              <button
                className={primary}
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
              </button>
              <a
                className={action}
                target="_blank"
                rel="noreferrer"
                href={'https://wa.me/?text=' + encodeURIComponent(link)}
              >
                WhatsApp
              </a>
              <button className={action} onClick={download}>
                Download QR
              </button>
            </div>
            <p role="status">{message}</p>
          </>
        ) : (
          <p>No live trips available.</p>
        )}
      </div>
      {slug && (
        <QRCodeCanvas
          id="referral-qr"
          value={link}
          size={512}
          marginSize={4}
          style={{ width: 156, height: 156 }}
        />
      )}
    </div>
  );
}
function Review({
  r,
  hub,
  refresh,
}: {
  r: Credit;
  hub: Hub;
  refresh: () => void;
}) {
  const [operation, setOperation] = useState(
    r.decision === 'Pending'
      ? 'Approve'
      : r.state === 'Ready'
        ? 'Settle'
        : 'Change credit',
  );
  const [user, setUser] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const select =
    operation === 'Change credit' || operation === 'Assign handler';
  async function save() {
    if (
      !confirm(
        operation +
          ' for ' +
          r.full_name +
          '? ' +
          (operation === 'Settle'
            ? 'Confirm you have already paid ' +
              money(r.amount) +
              '. This locks the record.'
            : ''),
      )
    )
      return;
    setBusy(true);
    const result = await supabase.rpc('sales_action', {
      p_id: r.id,
      p_action: operation,
      p_note: note,
      p_user: select && user !== 'none' ? user : null,
    });
    setBusy(false);
    if (result.error) setError(result.error.message);
    else refresh();
  }
  return (
    <form
      className="space-y-2 border-t border-stone-100 pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="flex flex-wrap gap-2">
        <AppSelect
          className={field}
          value={operation}
          aria-label="Review action"
          onChange={(e) => {
            setOperation(e.target.value);
            setUser('');
          }}
        >
          {r.decision === 'Pending' && (
            <>
              <option>Approve</option>
              <option>Reject</option>
            </>
          )}
          {r.state === 'Ready' && (
            <option value="Settle">Mark commission paid</option>
          )}
          <option>Change credit</option>
          <option>Assign handler</option>
        </AppSelect>
        {select && (
          <AppSelect
            required
            className={field}
            value={user}
            aria-label="Recipient"
            onChange={(e) => setUser(e.target.value)}
          >
            <option value="">Choose person</option>
            <option value="none">
              {operation === 'Change credit' ? 'Remove credit' : 'Team queue'}
            </option>
            {hub.team
              .filter((t) => t.enabled)
              .map((t) => (
                <option key={t.user_id} value={t.user_id}>
                  {t.name}
                </option>
              ))}
          </AppSelect>
        )}
        <input
          className={field + ' flex-auto'}
          aria-label="Reason or payout reference"
          required
          minLength={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            operation === 'Settle' ? 'Payout reference' : 'Reason for decision'
          }
        />
        <button disabled={busy} className={primary}>
          Save
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
const TODO = 'To do';
const rowCard = 'bg-white text-dark shadow-card rounded-lg px-4 py-3 text-sm';
const heading = 'text-sm font-semibold text-dark';
const chipBase =
  'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-button font-semibold whitespace-nowrap ';
const STATE_STYLE: Record<string, string> = {
  Ready: 'bg-success-bg text-success-fg',
  Paid: 'bg-info-bg text-info-fg',
  Estimate: 'bg-warning-bg text-warning-fg',
  'Awaiting payment': 'bg-warning-bg text-warning-fg',
  'Awaiting finance': 'bg-warning-bg text-warning-fg',
  'Awaiting attendance': 'bg-warning-bg text-warning-fg',
  Excluded: 'bg-danger-bg text-danger-fg',
};
const stateChip = (state: string) =>
  chipBase + (STATE_STYLE[state] ?? 'bg-background-warm text-dark-muted');
const shows = (r: Credit) =>
  ['Paid', 'Ready', 'Estimate'].includes(r.state) && r.amount != null;

type NameOf = (id: string) => string;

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
          placeholder={source === 'Other' ? 'Describe how (required)' : 'Note (optional)'}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap justify-end gap-2">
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
}: {
  r: Credit;
  hub: Hub;
  name: NameOf;
  refresh: () => void;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const manage = hub.admin && !r.paid;
  // Salespeople only get Details when there are finance figures to show; the history lives on the enquiry's Activity Timeline.
  const hasDetails = manage || !!r.finance || (hub.admin && !!r.events?.length);
  const canAsk = !hub.admin && r.state === 'Uncredited' && !!r.trip_id && r.decision !== 'Pending'
    && !['Referral', 'Duplicate withheld', 'Waitlist'].includes(r.origin);
  const askNow = canAsk && r.fully_paid;
  const waitingForPayment = canAsk && !r.fully_paid;
  const label = r.state === 'Uncredited' ? 'No credit yet' : r.state;
  const pill = 'inline-flex items-center gap-1 rounded-full bg-background-warm px-2.5 py-1 text-xs text-dark-muted';
  return (
    <article className={rowCard + ' space-y-3' + (askNow ? ' border-l-4 border-primary' : '')}>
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

      <div className="flex flex-wrap gap-1.5">
        <span className={pill}>Credit: <strong className="text-dark">{r.seller ? name(r.seller) : 'None'}</strong></span>
        <span className={pill}>Handler: <strong className="text-dark">{r.handler ? name(r.handler) : 'Team queue'}</strong></span>
        <span className={pill}>{r.origin}</span>
        {r.fully_paid
          ? <span className={pill + ' !bg-success-bg !text-success-fg font-semibold'}><CheckCircle size={13} weight="fill" aria-hidden="true" /> Fully paid</span>
          : !!r.trip_id && <span className={pill + ' !bg-warning-bg !text-warning-fg font-semibold'}><Clock size={13} weight="fill" aria-hidden="true" /> Payment pending</span>}
      </div>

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
                {open ? 'Hide' : manage ? 'Manage' : 'Details'}
                <CaretDown size={14} className={open ? 'rotate-180' : ''} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
      {open && (
        <div className="space-y-3">
          {r.finance && <FinanceLine f={r.finance} />}
          {manage && <Review r={r} hub={hub} refresh={refresh} />}
          {hub.admin && (
            <p className="text-xs text-dark-muted break-all">
              Created by {r.creator ? name(r.creator) : '—'}
            </p>
          )}
          {hub.admin && !!r.events?.length && (
            <Disclosure title={<>History</>}>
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
          className="font-semibold tabular-nums text-primary hover:underline"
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
          ' !space-y-0 w-full text-left border-2 ' +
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
                      className="inline-flex items-center gap-1 rounded-md bg-background-warm px-2 py-0.5 font-button font-semibold hover:bg-stone-200"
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
  const [query, setQuery] = useState('');
  const [seller, setSeller] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [tripFilter, setTripFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [handlerFilter, setHandlerFilter] = useState('');
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [work, setWork] = useState<Record<string, Workload[]>>({});
  const [limit, setLimit] = useState(25);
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
  // New claims and decisions show up without pressing Refresh: the bell announces them, and we also
  // re-read when the tab regains focus and every 45s while it is visible (a safety net if realtime drops).
  useEffect(() => {
    const reload = () => setVersion((v) => v + 1);
    const tick = window.setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 45000);
    window.addEventListener(REFERRAL_UPDATE_EVENT, reload);
    window.addEventListener('focus', reload);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener(REFERRAL_UPDATE_EVENT, reload);
      window.removeEventListener('focus', reload);
    };
  }, []);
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
  function refresh() {
    setError('');
    setHub(undefined);
    setVersion((v) => v + 1);
  }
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
  const sum = (list: Credit[]) => money(list.reduce((a, r) => a + r.amount, 0));
  const customers = rows.filter((r) => !over.has(r.trip_id));
  // Admins start on what needs doing; a salesperson keeps the full set of tabs.
  const groups: Record<string, Credit[]> = admin
    ? { [TODO]: [...pending, ...ready], Customers: customers, Earnings: credited, Paid: paid }
    : { Customers: customers, Claims: claims, Earnings: credited, Payable: ready, Paid: paid };
  const tab = picked ?? (customer ? 'Customers' : admin ? TODO : 'Customers');
  const tabs = admin ? [TODO, 'Team', 'Customers', 'Earnings', 'Paid'] : Object.keys(groups);
  const openTab: Go = (next, o = {}) => {
    setPicked(next);
    setParams({});
    setQuery('');
    setTripFilter('');
    setStateFilter(o.state ?? '');
    setHandlerFilter(o.handler ?? '');
    setSeller(o.seller ?? seller);
    setLimit(25);
  };
  // A link to one customer (from a claim alert) still opens it, whatever its trip.
  const base = customer && tab === 'Customers' ? rows : (groups[tab] ?? []);
  const needle = query.trim().toLowerCase();
  const list = base.filter((r) =>
    customer
      ? r.id === customer
      : (!tripFilter || r.trip_id === tripFilter) &&
        (!stateFilter || r.state === stateFilter) &&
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
  const summary: { label: string; value: string | number; hint?: string; go: () => void; hot?: boolean }[] = [
    {
      label: 'Claims to review',
      value: pending.length,
      hot: pending.length > 0,
      go: () => openTab(admin ? TODO : 'Claims'),
    },
    {
      label: 'Ready to pay',
      value: sum(ready),
      hint: `${ready.length} ${ready.length === 1 ? 'traveller' : 'travellers'}`,
      hot: ready.length > 0,
      go: () => openTab(admin ? TODO : 'Payable'),
    },
    {
      label: 'Estimated',
      value: sum(estimates),
      hint: 'Waiting for final figures',
      go: () => openTab('Earnings', { state: 'Estimate' }),
    },
    {
      label: 'Paid so far',
      value: sum(paid),
      hint: `${paid.length} ${paid.length === 1 ? 'traveller' : 'travellers'}`,
      go: () => openTab('Paid'),
    },
  ];
  return (
    <AdminLayout
      title={hub?.admin ? 'Referral Payouts' : 'My Earnings'}
      subtitle={
        hub?.admin
          ? 'Review referral claims and pay commission'
          : 'Referral credit, trip profit and commission'
      }
    >
      <div className="space-y-4 max-w-6xl mx-auto">
        <div className="flex gap-2 items-center flex-wrap">
          <button className={action} onClick={refresh}>
            Refresh
          </button>
          {hub?.admin && (
            <>
              <Link to="/admin/trip-finance" className={action}>
                Trip Finance
              </Link>
              <AppSelect
                className={field}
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
            </>
          )}
        </div>
        {error ? (
          <p role="alert">{error}</p>
        ) : !hub ? (
          <p>Loading referrals…</p>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {summary.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={c.go}
                  className={
                    card +
                    ' !space-y-0 text-left border-2 transition-colors hover:border-primary/40 ' +
                    (c.hot ? 'border-warning-border' : 'border-transparent')
                  }
                >
                  <span className="text-xs text-dark-muted">{c.label}</span>
                  <span className="block text-xl font-semibold leading-tight tabular-nums">
                    {c.value}
                  </span>
                  {c.hint && <span className="block text-xs text-dark-muted">{c.hint}</span>}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5 overflow-x-auto app-scroll pb-1">
              {[...tabs, 'Share links'].map((t) => (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  className={tab === t ? primary : action}
                  onClick={() => openTab(t)}
                >
                  {t}
                  {t !== 'Share links' && <> {tabLabel(t)}</>}
                </button>
              ))}
            </div>
            {tab === 'Share links' ? (
              <Links hub={hub} />
            ) : tab === 'Team' && admin ? (
              <Team hub={hub} over={over} seen={seen} work={work} go={openTab} />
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
                {customer ? (
                  <button className={action} onClick={() => setParams({})}>
                    Show all customers
                  </button>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <input
                      className={field + ' flex-1 min-w-[14rem]'}
                      type="search"
                      aria-label="Search"
                      placeholder="Search customer, trip, booking ID or status"
                      value={query}
                      onChange={(e) => { setQuery(e.target.value); setLimit(25); }}
                    />
                    <AppSelect
                      className={field}
                      aria-label="Filter by trip"
                      value={tripFilter}
                      onChange={(e) => { setTripFilter(e.target.value); setLimit(25); }}
                    >
                      <option value="">All trips</option>
                      {tripOptions.map(([id, title]) => (
                        <option key={id} value={id}>
                          {title || 'Trip'}
                        </option>
                      ))}
                    </AppSelect>
                    <AppSelect
                      className={field}
                      aria-label="Filter by status"
                      value={stateFilter}
                      onChange={(e) => { setStateFilter(e.target.value); setLimit(25); }}
                    >
                      <option value="">All statuses</option>
                      {stateOptions.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </AppSelect>
                    {admin && (
                      <AppSelect
                        className={field}
                        aria-label="Filter by handler"
                        value={handlerFilter}
                        onChange={(e) => { setHandlerFilter(e.target.value); setLimit(25); }}
                      >
                        <option value="">All handlers</option>
                        <option value="none">Nobody (team queue)</option>
                        {hub.team.map((t) => (
                          <option key={t.user_id} value={t.user_id}>
                            {t.name}
                          </option>
                        ))}
                      </AppSelect>
                    )}
                  </div>
                )}
                {!customer && (
                  <p className="text-xs text-dark-muted" aria-live="polite">
                    Showing {Math.min(limit, list.length)} of {list.length}
                    {handlerFilter && ' · open enquiries only'}
                  </p>
                )}
                {!list.length && (
                  <p className={card}>
                    No matching records.{' '}
                    <Link className="text-primary" to="/admin/enquiries">
                      Open enquiries
                    </Link>
                  </p>
                )}
                <div className="space-y-2">
                  {list.slice(0, limit).map((r) => (
                    <RecordRow
                      key={r.id}
                      r={r}
                      hub={hub}
                      name={name}
                      refresh={refresh}
                      startOpen={!!customer}
                    />
                  ))}
                </div>
                {list.length > limit && (
                  <button className={action} onClick={() => setLimit(limit + 25)}>
                    Show more
                  </button>
                )}
              </>
            )}
            <Disclosure title={<>How commission works</>}>
              <p className="mt-2">
                Domestic trips pay 30% and international trips 15% of the positive profit, per booked
                traveller. Publish estimates and finalise figures in Trip Finance. A commission becomes
                payable only with final figures, full payment and confirmed attendance. Mark it paid
                only after the money has been sent.
              </p>
              {!admin && (
                <p className="mt-1">
                  Open an enquiry to request referral credit. Handling calls or collecting money earns
                  no automatic credit.
                </p>
              )}
            </Disclosure>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
function FinanceLine({ f }: { f: NonNullable<Credit['finance']> }) {
  return (
    <div className="rounded-md bg-stone-50 p-3 leading-6">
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
