import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import Button from '../components/ui/Button';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { usePageMeta } from '../hooks/usePageMeta';
import { pageTitle, WHATSAPP_NUMBER } from '../constants/site';
import { formatDate, formatPrice, getWhatsAppLink } from '../utils/utils-index';
import { fetchMyBookings, type MyBooking, type MyBookingsData, type MyPayment, type MyWaitlistSpot } from '../services/api/myBookings';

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

const today = () => new Date().toISOString().slice(0, 10);
const isInFuture = (iso: string) => new Date(iso).getTime() > Date.now();
const money = (n: number | null | undefined) => formatPrice(Number(n) || 0);
const isCancelled = (b: MyBooking) => b.booking_state === 'cancelled' || !!b.cancelled_at;
const balanceOf = (b: MyBooking) => Math.max((Number(b.total_amount) || 0) - (Number(b.amount_paid) || 0), 0);
/** A trip is over once it is a completed trip, or its start date has passed. */
const isPast = (b: MyBooking) => b.trip_kind === 'completed' || (!!b.start_date && b.start_date < today());

function Pill({ tone, children }: { tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; children: ReactNode }) {
  const tones = {
    success: 'bg-success-bg text-success-fg border-success-border',
    warning: 'bg-warning-bg text-warning-fg border-warning-border',
    danger: 'bg-danger-bg text-danger-fg border-danger-border',
    info: 'bg-info-bg text-info-fg border-info-border',
    neutral: 'bg-background-warm text-dark-muted border-background-warm',
  };
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

function PaymentHistory({ payments }: { payments: MyPayment[] }) {
  if (payments.length === 0) return null;
  return (
    <details className="mt-4 rounded-lg border border-background-warm">
      <summary className="cursor-pointer select-none px-3 py-2.5 text-sm font-semibold text-dark">
        Payment history ({payments.length})
      </summary>
      <ul className="divide-y divide-background-warm border-t border-background-warm">
        {payments.map((p) => (
          <li key={p.id} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="font-medium text-dark">
                {PAYMENT_LABEL[p.payment_type] ?? p.payment_type}
                {p.status === 'pending' && <span className="ml-2"><Pill tone="warning">Invoice raised, unpaid</Pill></span>}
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
    </details>
  );
}

function BookingCard({ b }: { b: MyBooking }) {
  const cancelled = isCancelled(b);
  const past = isPast(b);
  const balance = balanceOf(b);
  const overdue = !cancelled && !past && balance > 0 && !!b.balance_due_date && b.balance_due_date < today();
  const title = b.trip_title ?? 'Ulaa trip';

  let status: ReactNode;
  if (cancelled) status = <Pill tone="danger">Cancelled</Pill>;
  else if (b.is_no_show) status = <Pill tone="neutral">Did not travel</Pill>;
  else if (past) status = <Pill tone="neutral">Trip completed</Pill>;
  else if (overdue) status = <Pill tone="danger">Balance overdue</Pill>;
  else if (balance <= 0 && (Number(b.total_amount) || 0) > 0) status = <Pill tone="success">Fully paid</Pill>;
  else status = <Pill tone="info">{STAGE_LABEL[b.journey_stage] ?? 'Booked'}</Pill>;

  const askAboutPayment = getWhatsAppLink(
    WHATSAPP_NUMBER,
    `Hi! I'd like to pay the balance of ${money(balance)} for ${title}${b.booking_id ? ` (booking ${b.booking_id})` : ''}.`,
  );

  return (
    <article className="rounded-2xl bg-white p-5 shadow-warm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold text-dark sm:text-xl">
            {b.trip_slug && !past && b.trip_kind === 'upcoming'
              ? <Link to={`/trips/${b.trip_slug}`} className="hover:text-primary">{title}</Link>
              : title}
          </h3>
          <p className="mt-0.5 text-sm text-dark-muted">
            {b.start_date ? formatDate(b.start_date) : 'Date to be confirmed'}
            {b.end_date && b.end_date !== b.start_date ? ` – ${formatDate(b.end_date)}` : ''}
          </p>
        </div>
        {status}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
        {b.booking_id && (
          <div><dt className="text-xs text-dark-muted">Booking ID</dt><dd className="font-medium text-dark">{b.booking_id}</dd></div>
        )}
        {(b.group_size ?? 0) > 1 && (
          <div><dt className="text-xs text-dark-muted">Group</dt><dd className="font-medium text-dark">{b.group_size} travellers</dd></div>
        )}
        {b.total_amount != null && (
          <div><dt className="text-xs text-dark-muted">Trip total</dt><dd className="font-medium text-dark">{money(b.total_amount)}</dd></div>
        )}
        <div><dt className="text-xs text-dark-muted">Paid</dt><dd className="font-medium text-dark">{money(b.amount_paid)}</dd></div>
        {!cancelled && !past && balance > 0 && (
          <div><dt className="text-xs text-dark-muted">Balance</dt><dd className={`font-semibold ${overdue ? 'text-danger-fg' : 'text-dark'}`}>{money(balance)}</dd></div>
        )}
        {!cancelled && !past && balance > 0 && b.balance_due_date && (
          <div><dt className="text-xs text-dark-muted">Balance due by</dt><dd className={`font-medium ${overdue ? 'text-danger-fg' : 'text-dark'}`}>{formatDate(b.balance_due_date, { month: 'short' })}</dd></div>
        )}
        {cancelled && b.cancelled_at && (
          <div><dt className="text-xs text-dark-muted">Cancelled on</dt><dd className="font-medium text-dark">{formatDate(b.cancelled_at, { month: 'short' })}</dd></div>
        )}
        {cancelled && (
          <div><dt className="text-xs text-dark-muted">Refunded</dt><dd className="font-medium text-dark">{money(b.refund_amount)}</dd></div>
        )}
      </dl>

      {!cancelled && !past && (b.meeting_point || b.meeting_time) && (
        <p className="mt-4 rounded-lg bg-background px-3 py-2.5 text-sm text-dark">
          <span className="font-semibold">Meeting point: </span>
          {[b.meeting_point, b.meeting_time].filter(Boolean).join(' · ')}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-3">
        {!cancelled && !past && balance > 0 && (
          <a href={askAboutPayment} target="_blank" rel="noopener noreferrer">
            <Button variant={overdue ? 'outlineDanger' : 'primary'} size="sm">Pay balance on WhatsApp</Button>
          </a>
        )}
        {past && !cancelled && b.album_published && b.trip_slug && (
          <Link to={`/completed-trips/${b.trip_slug}`}><Button variant="outline" size="sm">See the trip album</Button></Link>
        )}
        {!cancelled && !past && b.trip_slug && b.trip_kind === 'upcoming' && b.trip_status === 'published' && (
          <Link to={`/trips/${b.trip_slug}`}><Button variant="outline" size="sm">Trip details</Button></Link>
        )}
      </div>

      <PaymentHistory payments={b.payments} />
    </article>
  );
}

function WaitlistCard({ w }: { w: MyWaitlistSpot }) {
  const offerLive = w.status === 'notified' && (!w.offer_expiry || isInFuture(w.offer_expiry));
  const offerPassed = w.status === 'notified' && !offerLive;
  return (
    <article className="rounded-2xl bg-white p-5 shadow-warm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold text-dark">{w.trip_title ?? 'Ulaa trip'}</h3>
          {w.start_date && <p className="mt-0.5 text-sm text-dark-muted">{formatDate(w.start_date)}</p>}
        </div>
        {offerLive ? <Pill tone="success">Seat available for you</Pill>
          : offerPassed ? <Pill tone="warning">Offer time passed</Pill>
          : <Pill tone="info">On the waitlist</Pill>}
      </div>
      <p className="mt-3 text-sm text-dark">
        {offerLive
          ? `A seat has opened up for you${w.offer_expiry ? `. Please confirm before ${formatDate(w.offer_expiry, { month: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}. Message us on WhatsApp to take it.`
          : offerPassed
            ? 'The time to take the seat has passed. Message us on WhatsApp and we will see what we can do.'
            : `Your place in the queue: ${w.position}. We will contact you if a seat opens up.`}
      </p>
      {(offerLive || offerPassed) && (
        <a className="mt-3 inline-block" href={getWhatsAppLink(WHATSAPP_NUMBER, `Hi! About my waitlist spot for ${w.trip_title ?? 'the trip'}.`)} target="_blank" rel="noopener noreferrer">
          <Button variant="primary" size="sm">Message us on WhatsApp</Button>
        </a>
      )}
    </article>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 font-display text-xl font-bold text-dark sm:text-2xl">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

/** The signed-in customer's home: their upcoming and past trips, payments, cancellations and waitlist spots. */
export default function MyAccountPage() {
  usePageMeta({ title: pageTitle('My account'), path: '/me' });
  const { user, loading, signOut } = useCustomerAuth();
  const [data, setData] = useState<MyBookingsData | null>(null);
  const [failed, setFailed] = useState(false);
  const userId = user?.id;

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
  const active = bookings.filter((b) => !isCancelled(b));
  const upcoming = active.filter((b) => !isPast(b)).sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? ''));
  const past = active.filter(isPast);
  const cancelled = bookings.filter(isCancelled);
  const waitlist = data?.waitlist ?? [];
  const empty = data && bookings.length === 0 && waitlist.length === 0;

  return (
    <Layout>
      <section className="bg-background px-4 pb-16 pt-28 sm:pt-32">
        <div className="mx-auto w-full max-w-3xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-dark sm:text-3xl">Your account</h1>
              <p className="mt-1 text-sm text-dark-muted">Signed in as <span className="font-medium text-dark">{user.email}</span></p>
            </div>
            <Button variant="outline" size="sm" onClick={() => { void signOut(); }}>Sign out</Button>
          </div>

          {!data && !failed && <p className="mt-8 text-sm text-dark-muted" role="status">Loading your trips…</p>}

          {failed && (
            <div className="mt-8 rounded-2xl bg-white p-5 shadow-warm" role="alert">
              <p className="text-sm text-dark">We couldn't load your trips right now. Please refresh, or message us on WhatsApp if it keeps happening.</p>
            </div>
          )}

          {empty && (
            <div className="mt-8 rounded-2xl bg-white p-6 shadow-warm">
              <p className="text-sm text-dark">
                We couldn't find any bookings under this email. If you booked with a different email or a friend booked for you, sign in with that email, or message us on WhatsApp and we'll help.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to="/trips"><Button variant="primary" size="md">See upcoming trips</Button></Link>
                <a href={getWhatsAppLink(WHATSAPP_NUMBER)} target="_blank" rel="noopener noreferrer"><Button variant="outline" size="md">WhatsApp us</Button></a>
              </div>
            </div>
          )}

          {upcoming.length > 0 && <Section title="Upcoming trips">{upcoming.map((b) => <BookingCard key={b.id} b={b} />)}</Section>}
          {waitlist.length > 0 && <Section title="Waitlist">{waitlist.map((w) => <WaitlistCard key={w.id} w={w} />)}</Section>}
          {past.length > 0 && <Section title="Past trips">{past.map((b) => <BookingCard key={b.id} b={b} />)}</Section>}
          {cancelled.length > 0 && <Section title="Cancelled bookings">{cancelled.map((b) => <BookingCard key={b.id} b={b} />)}</Section>}

          {data && !empty && (
            <div className="mt-8">
              <Link to="/trips"><Button variant="primary" size="md">See upcoming trips</Button></Link>
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}
