import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CaretRight, WarningCircle } from '@phosphor-icons/react';
import Layout from '../components/layout/Layout';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import BottomSheet from '../components/ui/BottomSheet';
import LoadErrorState from '../components/ui/LoadErrorState';
import TripCardCover from '../components/ui/TripCardCover';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { useIsPhone } from '../hooks/useIsPhone';
import { usePageMeta } from '../hooks/usePageMeta';
import { pageTitle, WHATSAPP_NUMBER } from '../constants/site';
import { PLACEHOLDER_IMAGE, formatDate, formatPrice, getWhatsAppLink } from '../utils/utils-index';
import {
  fetchMyBookings,
  type MyBooking,
  type MyBookingsData,
  type MyPayment,
  type MyWaitlistSpot,
} from '../services/api/myBookings';

/* ---------- helpers ---------- */

const STAGE_LABEL: Record<string, string> = {
  advance_pending: 'Awaiting booking amount',
  advance_paid: 'Booking amount paid',
  confirmed: 'Confirmed',
  balance_pending: 'Balance pending',
  fully_paid: 'Fully paid',
  checked_in: 'Checked in',
  completed: 'Trip completed',
};

const PAYMENT_LABEL: Record<MyPayment['payment_type'], string> = {
  booking_amount: 'Booking amount',
  advance: 'Advance',
  installment: 'Instalment',
  balance: 'Balance',
  full_payment: 'Full payment',
  addon: 'Add-on',
  refund: 'Refund',
};

type Tab = 'upcoming' | 'past' | 'cancelled' | 'waitlist';
type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const todayIso = () => new Date().toISOString().slice(0, 10);
const isInFuture = (iso: string) => new Date(iso).getTime() > Date.now();
const money = (n: number | null | undefined) => formatPrice(Number(n) || 0);
const isCancelled = (b: MyBooking) => b.booking_state === 'cancelled' || !!b.cancelled_at;
const isPast = (b: MyBooking) => b.trip_kind === 'completed' || (!!b.start_date && b.start_date < todayIso());
const balanceOf = (b: MyBooking) => Math.max((Number(b.total_amount) || 0) - (Number(b.amount_paid) || 0), 0);
const isOverdue = (b: MyBooking) =>
  !isCancelled(b) && !isPast(b) && balanceOf(b) > 0 && !!b.balance_due_date && b.balance_due_date < todayIso();
const dateLine = (b: { start_date: string | null; end_date?: string | null }) =>
  b.start_date
    ? `${formatDate(b.start_date, { month: 'short' })}${b.end_date && b.end_date !== b.start_date ? ` – ${formatDate(b.end_date, { month: 'short' })}` : ''}`
    : 'Date to be confirmed';

function statusOf(b: MyBooking): { tone: Tone; label: string } {
  if (isCancelled(b)) return { tone: 'danger', label: 'Cancelled' };
  if (b.is_no_show) return { tone: 'neutral', label: 'Did not travel' };
  if (isPast(b)) return { tone: 'neutral', label: 'Trip completed' };
  if (isOverdue(b)) return { tone: 'danger', label: 'Balance overdue' };
  if (balanceOf(b) <= 0 && (Number(b.total_amount) || 0) > 0) return { tone: 'success', label: 'Fully paid' };
  return { tone: 'info', label: STAGE_LABEL[b.journey_stage] ?? 'Booked' };
}

function balanceMessage(b: MyBooking): string {
  return `Hi! I'd like to pay the balance of ${money(balanceOf(b))} for ${b.trip_title ?? 'my trip'}${b.booking_id ? ` (booking ${b.booking_id})` : ''}.`;
}

/* ---------- small pieces ---------- */

function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const tones: Record<Tone, string> = {
    success: 'bg-success-bg text-success-fg border-success-border',
    warning: 'bg-warning-bg text-warning-fg border-warning-border',
    danger: 'bg-danger-bg text-danger-fg border-danger-border',
    info: 'bg-info-bg text-info-fg border-info-border',
    neutral: 'bg-background-warm text-dark-muted border-background-warm',
  };
  return <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

function Thumb({ src, crop, alt }: { src: string | null; crop: MyBooking['cover_image_crop']; alt: string }) {
  return (
    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-background-warm sm:h-28 sm:w-36">
      <TripCardCover src={src || PLACEHOLDER_IMAGE} alt={alt} crop={crop} />
    </div>
  );
}

function ProgressBar({ paid, total }: { paid: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-background-warm" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Amount paid">
      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ---------- list rows (the "My orders" pattern) ---------- */

function BookingRow({ b, onOpen }: { b: MyBooking; onOpen: () => void }) {
  const st = statusOf(b);
  const cancelled = isCancelled(b);
  const past = isPast(b);
  const balance = balanceOf(b);
  const title = b.trip_title ?? 'Ulaa trip';
  return (
    <article className="rounded-xl bg-white p-3 shadow-card sm:p-4">
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 text-left sm:gap-4" aria-label={`View ${title} booking`}>
        <Thumb src={b.cover_image} crop={b.cover_image_crop} alt="" />
        <div className="min-w-0 flex-1">
          <Pill tone={st.tone}>{st.label}</Pill>
          <h3 className="mt-1.5 truncate font-display text-base font-bold text-dark sm:text-lg">{title}</h3>
          <p className="text-xs text-dark-muted sm:text-sm">{dateLine(b)}</p>
          <p className="mt-1 text-sm text-dark">
            {cancelled
              ? <>Refunded <span className="font-semibold">{money(b.refund_amount)}</span></>
              : past
                ? <>Paid <span className="font-semibold">{money(b.amount_paid)}</span></>
                : balance > 0
                  ? <><span className="font-semibold">{money(b.amount_paid)}</span> paid · <span className={`font-semibold ${st.tone === 'danger' ? 'text-danger-fg' : ''}`}>{money(balance)}</span> due</>
                  : <>Paid in full <span className="font-semibold">{money(b.amount_paid)}</span></>}
          </p>
        </div>
        <CaretRight size={18} className="shrink-0 text-dark-muted" aria-hidden="true" />
      </button>
      {!cancelled && !past && balance > 0 && (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-background-warm pt-3">
          <p className="text-xs text-dark-muted">
            {b.balance_due_date ? `Pay by ${formatDate(b.balance_due_date, { month: 'short' })}` : 'Balance pending'}
          </p>
          <a href={getWhatsAppLink(WHATSAPP_NUMBER, balanceMessage(b))} target="_blank" rel="noopener noreferrer">
            <Button variant={isOverdue(b) ? 'outlineDanger' : 'primary'} size="sm">Pay balance</Button>
          </a>
        </div>
      )}
    </article>
  );
}

function WaitlistRow({ w, onOpen }: { w: MyWaitlistSpot; onOpen: () => void }) {
  const live = w.status === 'notified' && (!w.offer_expiry || isInFuture(w.offer_expiry));
  const passed = w.status === 'notified' && !live;
  return (
    <article className="rounded-xl bg-white p-3 shadow-card sm:p-4">
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 text-left sm:gap-4" aria-label={`View ${w.trip_title ?? 'trip'} waitlist spot`}>
        <Thumb src={w.cover_image} crop={w.cover_image_crop} alt="" />
        <div className="min-w-0 flex-1">
          {live ? <Pill tone="success">Seat available for you</Pill>
            : passed ? <Pill tone="warning">Offer time passed</Pill>
            : <Pill tone="info">On the waitlist</Pill>}
          <h3 className="mt-1.5 truncate font-display text-base font-bold text-dark sm:text-lg">{w.trip_title ?? 'Ulaa trip'}</h3>
          {w.start_date && <p className="text-xs text-dark-muted sm:text-sm">{formatDate(w.start_date, { month: 'short' })}</p>}
          {!live && !passed && <p className="mt-1 text-sm text-dark">Your place in the queue: <span className="font-semibold">{w.position}</span></p>}
        </div>
        <CaretRight size={18} className="shrink-0 text-dark-muted" aria-hidden="true" />
      </button>
    </article>
  );
}

/* ---------- detail (bottom sheet on phones, dialog on desktop) ---------- */

function DetailRow({ label, value, tone }: { label: string; value: ReactNode; tone?: 'danger' }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <dt className="text-dark-muted">{label}</dt>
      <dd className={`text-right font-medium ${tone === 'danger' ? 'text-danger-fg' : 'text-dark'}`}>{value}</dd>
    </div>
  );
}

function BookingDetail({ b }: { b: MyBooking }) {
  const st = statusOf(b);
  const cancelled = isCancelled(b);
  const past = isPast(b);
  const balance = balanceOf(b);
  const total = Number(b.total_amount) || 0;
  return (
    <div className="space-y-5">
      <div className="flex gap-3">
        <Thumb src={b.cover_image} crop={b.cover_image_crop} alt={b.trip_title ?? ''} />
        <div className="min-w-0">
          <Pill tone={st.tone}>{st.label}</Pill>
          <p className="mt-1.5 font-display text-lg font-bold leading-snug text-dark">{b.trip_title ?? 'Ulaa trip'}</p>
          <p className="text-sm text-dark-muted">{dateLine(b)}</p>
        </div>
      </div>

      {!cancelled && total > 0 && (
        <div>
          <div className="mb-1.5 flex justify-between text-sm">
            <span className="font-semibold text-dark">{money(b.amount_paid)} paid</span>
            <span className="text-dark-muted">of {money(total)}</span>
          </div>
          <ProgressBar paid={Number(b.amount_paid) || 0} total={total} />
        </div>
      )}

      <dl className="divide-y divide-background-warm rounded-lg border border-background-warm px-3">
        {b.booking_id && <DetailRow label="Booking ID" value={b.booking_id} />}
        {(b.group_size ?? 0) > 1 && <DetailRow label="Group" value={`${b.group_size} travellers`} />}
        {total > 0 && <DetailRow label="Trip total" value={money(total)} />}
        <DetailRow label="Paid" value={money(b.amount_paid)} />
        {!cancelled && !past && balance > 0 && <DetailRow label="Balance" value={money(balance)} tone={isOverdue(b) ? 'danger' : undefined} />}
        {!cancelled && !past && balance > 0 && b.balance_due_date && (
          <DetailRow label="Balance due by" value={formatDate(b.balance_due_date, { month: 'short' })} tone={isOverdue(b) ? 'danger' : undefined} />
        )}
        {cancelled && b.cancelled_at && <DetailRow label="Cancelled on" value={formatDate(b.cancelled_at, { month: 'short' })} />}
        {cancelled && <DetailRow label="Refunded" value={money(b.refund_amount)} />}
        {!cancelled && !past && b.meeting_point && <DetailRow label="Meeting point" value={b.meeting_point} />}
        {!cancelled && !past && b.meeting_time && <DetailRow label="Meeting time" value={b.meeting_time} />}
      </dl>

      {b.payments.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-bold text-dark">Payments</h4>
          <ul className="divide-y divide-background-warm rounded-lg border border-background-warm">
            {b.payments.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-dark">
                    {PAYMENT_LABEL[p.payment_type] ?? p.payment_type}
                    {p.status === 'pending' && <span className="ml-2"><Pill tone="warning">Unpaid invoice</Pill></span>}
                  </p>
                  <p className="text-xs text-dark-muted">
                    {formatDate(p.paid_at, { month: 'short' })}
                    {p.payment_method ? ` · ${p.payment_method.toUpperCase()}` : ''}
                    {p.invoice_number ? ` · ${p.invoice_number}` : ''}
                  </p>
                </div>
                <p className={`shrink-0 font-semibold ${p.payment_type === 'refund' ? 'text-success-fg' : 'text-dark'}`}>
                  {p.payment_type === 'refund' ? '+' : ''}{money(p.amount)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function BookingActions({ b }: { b: MyBooking }) {
  const cancelled = isCancelled(b);
  const past = isPast(b);
  const balance = balanceOf(b);
  return (
    <div className="flex flex-wrap gap-3">
      {!cancelled && !past && balance > 0 && (
        <a href={getWhatsAppLink(WHATSAPP_NUMBER, balanceMessage(b))} target="_blank" rel="noopener noreferrer" className="flex-1">
          <Button variant={isOverdue(b) ? 'outlineDanger' : 'primary'} size="md" fullWidth>Pay balance</Button>
        </a>
      )}
      {past && !cancelled && b.album_published && b.trip_slug && (
        <Link to={`/completed-trips/${b.trip_slug}`} className="flex-1"><Button variant="primary" size="md" fullWidth>See the trip album</Button></Link>
      )}
      {!cancelled && !past && b.trip_kind === 'upcoming' && b.trip_status === 'published' && b.trip_slug && (
        <Link to={`/trips/${b.trip_slug}`} className="flex-1"><Button variant="outline" size="md" fullWidth>Trip details</Button></Link>
      )}
      <a href={getWhatsAppLink(WHATSAPP_NUMBER, `Hi! I need help with my booking${b.booking_id ? ` ${b.booking_id}` : ''}.`)} target="_blank" rel="noopener noreferrer" className="flex-1">
        <Button variant="ghost" size="md" fullWidth>Need help?</Button>
      </a>
    </div>
  );
}

function WaitlistDetail({ w }: { w: MyWaitlistSpot }) {
  const live = w.status === 'notified' && (!w.offer_expiry || isInFuture(w.offer_expiry));
  const passed = w.status === 'notified' && !live;
  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <Thumb src={w.cover_image} crop={w.cover_image_crop} alt={w.trip_title ?? ''} />
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-snug text-dark">{w.trip_title ?? 'Ulaa trip'}</p>
          {w.start_date && <p className="text-sm text-dark-muted">{formatDate(w.start_date, { month: 'short' })}</p>}
        </div>
      </div>
      <p className="text-sm text-dark">
        {live
          ? `A seat has opened up for you${w.offer_expiry ? `. Please confirm before ${formatDate(w.offer_expiry, { month: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}. Message us on WhatsApp to take it.`
          : passed
            ? 'The time to take the seat has passed. Message us on WhatsApp and we will see what we can do.'
            : `Your place in the queue: ${w.position}. We will contact you if a seat opens up.`}
      </p>
      <dl className="divide-y divide-background-warm rounded-lg border border-background-warm px-3">
        <DetailRow label="Joined on" value={formatDate(w.joined_on, { month: 'short' })} />
        {!live && !passed && <DetailRow label="Queue position" value={w.position} />}
      </dl>
    </div>
  );
}

function WaitlistActions({ w }: { w: MyWaitlistSpot }) {
  return (
    <a href={getWhatsAppLink(WHATSAPP_NUMBER, `Hi! About my waitlist spot for ${w.trip_title ?? 'the trip'}.`)} target="_blank" rel="noopener noreferrer">
      <Button variant="primary" size="md" fullWidth>Message us on WhatsApp</Button>
    </a>
  );
}

type Selected = { kind: 'booking'; b: MyBooking } | { kind: 'waitlist'; w: MyWaitlistSpot } | null;

function DetailView({ selected, onClose }: { selected: Selected; onClose: () => void }) {
  const phone = useIsPhone();
  const open = selected !== null;
  const title = selected?.kind === 'booking' ? 'Booking details' : 'Waitlist spot';
  const body = selected?.kind === 'booking' ? <BookingDetail b={selected.b} /> : selected ? <WaitlistDetail w={selected.w} /> : null;
  const actions = selected?.kind === 'booking' ? <BookingActions b={selected.b} /> : selected ? <WaitlistActions w={selected.w} /> : null;
  if (phone) {
    return <BottomSheet open={open} onClose={onClose} title={title} footer={actions}>{body}</BottomSheet>;
  }
  return <Modal isOpen={open} onClose={onClose} title={title} size="md" footer={actions}>{body}</Modal>;
}

/* ---------- page ---------- */

function LoadingRows() {
  return (
    <div className="space-y-3" role="status" aria-label="Loading your trips">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex animate-pulse gap-3 rounded-xl bg-white p-3 shadow-card sm:gap-4 sm:p-4">
          <div className="h-20 w-20 shrink-0 rounded-lg bg-background-warm sm:h-28 sm:w-36" />
          <div className="flex-1 space-y-2 py-1">
            <div className="h-4 w-24 rounded-full bg-background-warm" />
            <div className="h-5 w-2/3 rounded-md bg-background-warm" />
            <div className="h-4 w-1/2 rounded-md bg-background-warm" />
          </div>
        </div>
      ))}
    </div>
  );
}

const EMPTY_COPY: Record<Tab, string> = {
  upcoming: 'No upcoming trips yet.',
  past: 'No past trips yet.',
  cancelled: 'No cancelled bookings.',
  waitlist: "You're not on any waitlist.",
};

/** The signed-in customer's trips, laid out like a shopping app's "My orders": filter chips, one compact row per booking, details in a sheet. */
export default function MyAccountPage() {
  usePageMeta({ title: pageTitle('My account'), path: '/me' });
  const { user, loading, signOut } = useCustomerAuth();
  const [data, setData] = useState<MyBookingsData | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab | null>(null);
  const [selected, setSelected] = useState<Selected>(null);
  const userId = user?.id;

  const load = useCallback(() => {
    setFailed(false);
    return fetchMyBookings().then(setData).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchMyBookings()
      .then((d) => { if (active) { setData(d); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [userId]);

  if (loading) {
    return (
      <Layout>
        <section className="flex min-h-[70vh] items-center justify-center bg-background px-4 pt-28">
          <p className="text-sm text-dark-muted" role="status">Loading your account…</p>
        </section>
      </Layout>
    );
  }
  if (!user) return <Navigate to="/sign-in?next=/me" replace />;

  const bookings = data?.bookings ?? [];
  const waitlist = data?.waitlist ?? [];
  const live = bookings.filter((b) => !isCancelled(b));
  const lists: Record<Tab, MyBooking[]> = {
    upcoming: live.filter((b) => !isPast(b)).sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? '')),
    past: live.filter(isPast),
    cancelled: bookings.filter(isCancelled),
    waitlist: [],
  };
  const counts: Record<Tab, number> = { upcoming: lists.upcoming.length, past: lists.past.length, cancelled: lists.cancelled.length, waitlist: waitlist.length };
  const tabs: { key: Tab; label: string }[] = [
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'past', label: 'Past' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'waitlist', label: 'Waitlist' },
  ];
  // Open on the first tab that has something in it, until the customer picks one.
  const activeTab: Tab = tab ?? tabs.find((t) => counts[t.key] > 0)?.key ?? 'upcoming';
  const nothingAtAll = !!data && bookings.length === 0 && waitlist.length === 0;
  const dueSoon = lists.upcoming.filter((b) => balanceOf(b) > 0);
  const overdueCount = dueSoon.filter(isOverdue).length;

  return (
    <Layout>
      <section className="bg-background px-4 pb-16 pt-24 sm:pt-32">
        <div className="mx-auto w-full max-w-3xl">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold text-dark sm:text-3xl">My trips</h1>
              <p className="mt-0.5 truncate text-sm text-dark-muted">{user.email}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => { void signOut(); }}>Sign out</Button>
          </div>

          {data && dueSoon.length > 0 && (
            <div className={`mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${overdueCount > 0 ? 'border-danger-border bg-danger-bg text-danger-fg' : 'border-warning-border bg-warning-bg text-warning-fg'}`} role="status">
              <WarningCircle size={20} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
              <p>
                {overdueCount > 0
                  ? `${overdueCount === 1 ? 'A balance payment is' : `${overdueCount} balance payments are`} overdue.`
                  : `${dueSoon.length === 1 ? 'You have a balance' : `You have ${dueSoon.length} balances`} to pay before your trip.`}{' '}
                Open the booking to see the amount and due date.
              </p>
            </div>
          )}

          {!nothingAtAll && !failed && (
            <div className="-mx-4 mt-5 overflow-x-auto px-4 scrollbar-hide" role="group" aria-label="Filter your trips">
              <div className="flex w-max gap-2">
                {tabs.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={activeTab === t.key}
                    onClick={() => setTab(t.key)}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-button font-medium transition-all ${
                      activeTab === t.key ? 'bg-primary text-white' : 'bg-white text-dark shadow-card hover:text-primary'
                    }`}
                  >
                    {t.label}
                    <span className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-xs font-semibold ${activeTab === t.key ? 'bg-white/25 text-white' : 'bg-background-warm text-dark-muted'}`}>{counts[t.key]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 space-y-3">
            {failed && <LoadErrorState what="your trips" onRetry={() => { void load(); }} />}
            {!data && !failed && <LoadingRows />}

            {nothingAtAll && (
              <div className="rounded-xl bg-white p-6 text-center shadow-card">
                <p className="text-sm text-dark">
                  We couldn't find any bookings under this email. If you booked with a different email, sign in with that one, or message us on WhatsApp and we'll help.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <Link to="/trips"><Button variant="primary" size="md">See upcoming trips</Button></Link>
                  <a href={getWhatsAppLink(WHATSAPP_NUMBER)} target="_blank" rel="noopener noreferrer"><Button variant="outline" size="md">WhatsApp us</Button></a>
                </div>
              </div>
            )}

            {data && !nothingAtAll && counts[activeTab] === 0 && (
              <div className="rounded-xl bg-white p-6 text-center shadow-card">
                <p className="text-sm text-dark-muted">{EMPTY_COPY[activeTab]}</p>
                {activeTab === 'upcoming' && <Link to="/trips" className="mt-3 inline-block"><Button variant="primary" size="sm">Browse trips</Button></Link>}
              </div>
            )}

            {activeTab !== 'waitlist' && lists[activeTab].map((b) => (
              <BookingRow key={b.id} b={b} onOpen={() => setSelected({ kind: 'booking', b })} />
            ))}
            {activeTab === 'waitlist' && waitlist.map((w) => (
              <WaitlistRow key={w.id} w={w} onOpen={() => setSelected({ kind: 'waitlist', w })} />
            ))}
          </div>
        </div>
      </section>
      <DetailView selected={selected} onClose={() => setSelected(null)} />
    </Layout>
  );
}
