import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, FileArrowDown, IdentificationCard, WarningCircle } from '@phosphor-icons/react';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import BottomSheet from '../../components/ui/BottomSheet';
import TripCardCover from '../../components/ui/TripCardCover';
import { useToast } from '../../components/ui/useToast';
import { useIsPhone } from '../../hooks/useIsPhone';
import { WHATSAPP_NUMBER } from '../../constants/site';
import { PLACEHOLDER_IMAGE, formatDate, getWhatsAppLink } from '../../utils/utils-index';
import { getUpcomingTripBySlug } from '../../services/api/trips';
import type { MyBooking, MyWaitlistSpot } from '../../services/api/myBookings';
import {
  PAYMENT_LABEL, balanceMessage, balanceOf, dateLine, initialsOf, isActiveUpcoming, isCancelled, isInFuture,
  isOverdue, isPast, money, statusOf, type Person, type Selected, type Tone,
} from './helpers';
import { actionClass } from './actionStyles';
import TravelCardView from './TravelCardView';
import { CopyButton, Countdown, DocsChecklist, MapsLink } from './extras';
import { MOTIVATION, type MotivationKey } from './motivation';
import { setRebookPrefill } from '../../utils/rebookPrefill';
import type { MyProfile, ProfileData } from '../../services/api/myProfile';

/* ---------- small building blocks ---------- */

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const tones: Record<Tone, string> = {
    success: 'bg-success-bg text-success-fg border-success-border',
    warning: 'bg-warning-bg text-warning-fg border-warning-border',
    danger: 'bg-danger-bg text-danger-fg border-danger-border',
    info: 'bg-info-bg text-info-fg border-info-border',
    neutral: 'bg-background-warm text-dark-muted border-background-warm',
  };
  return <span className={`inline-block whitespace-nowrap rounded-md border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Thumb({ src, crop, alt, className }: { src: string | null; crop: MyBooking['cover_image_crop']; alt: string; className: string }) {
  return (
    <div className={`shrink-0 overflow-hidden rounded-lg bg-background-warm ${className}`}>
      <TripCardCover src={src || PLACEHOLDER_IMAGE} alt={alt} crop={crop} />
    </div>
  );
}

export function ProgressBar({ paid, total }: { paid: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-background-warm" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Amount paid">
      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function DetailRow({ label, value, tone }: { label: string; value: ReactNode; tone?: 'danger' }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <dt className="shrink-0 text-dark-muted">{label}</dt>
      <dd className={`min-w-0 break-words text-right font-medium ${tone === 'danger' ? 'text-danger-fg' : 'text-dark'}`}>{value}</dd>
    </div>
  );
}

/* ---------- actions: itinerary PDF, Travel Card, pay balance ---------- */

/**
 * "Itinerary" (PDF) and "Travel Card" for a booking that hasn't travelled yet. Both are the same height,
 * keep their label on one line, and share a row (or stack when `stack` is set, e.g. in a narrow column).
 * Travel Card opens a viewer with the front and the back of the card instead of downloading blindly.
 */
export function DownloadButtons({ b, stack = false }: { b: MyBooking; stack?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  if (!isActiveUpcoming(b)) return null;

  async function itinerary() {
    if (!b.trip_slug || busy) return;
    setBusy(true);
    try {
      const trip = await getUpcomingTripBySlug(b.trip_slug);
      if (!trip || trip.hide_pdf_download) {
        toast.error("The itinerary isn't available for this trip yet. Message us on WhatsApp and we'll send it.");
        return;
      }
      const { downloadTripItineraryPdf } = await import('../../utils/tripItineraryPdf');
      await downloadTripItineraryPdf(trip);
    } catch (err) {
      console.error('Failed to generate itinerary PDF', err);
      toast.error("Couldn't create the itinerary PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const cls = actionClass('tonal', { grow: !stack, full: stack });
  return (
    <>
      <div className={`flex gap-2 ${stack ? 'flex-col' : ''}`}>
        {b.trip_kind === 'upcoming' && b.trip_slug && (
          <button type="button" className={cls} disabled={busy} aria-busy={busy || undefined} onClick={() => { void itinerary(); }}>
            {busy
              ? <span className="h-[18px] w-[18px] animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
              : <FileArrowDown size={18} aria-hidden="true" />}
            Itinerary
          </button>
        )}
        <button type="button" className={cls} onClick={() => setCardOpen(true)}>
          <IdentificationCard size={18} aria-hidden="true" /> Travel Card
        </button>
      </div>
      <TravelCardView name={b.full_name} open={cardOpen} onClose={() => setCardOpen(false)} />
    </>
  );
}

/** Solid, full-width "Pay balance" with the amount, on one line. Red once the balance is overdue. */
export function PayBalanceButton({ b }: { b: MyBooking }) {
  if (!isActiveUpcoming(b) || balanceOf(b) <= 0) return null;
  return (
    <a
      href={getWhatsAppLink(WHATSAPP_NUMBER, balanceMessage(b))}
      target="_blank"
      rel="noopener noreferrer"
      className={actionClass(isOverdue(b) ? 'payDanger' : 'pay', { full: true })}
    >
      Pay balance · {money(balanceOf(b))}
    </a>
  );
}

/* ---------- traveller details (what they gave our team) ---------- */

export function PersonCard({ p }: { p: Person }) {
  return (
    <section className="account-card min-w-0 rounded-lg bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-display text-base font-bold text-primary" aria-hidden="true">{initialsOf(p.full_name)}</span>
        <div className="min-w-0">
          <h3 className="break-words font-display text-lg font-bold text-dark">{p.full_name}</h3>
          <p className="break-words text-xs text-dark-muted">On: {p.trips.join(', ')}</p>
        </div>
      </div>
      <dl className="mt-3 divide-y divide-background-warm">
        <DetailRow label="Phone" value={p.phone || '—'} />
        <DetailRow label="Email" value={p.email || '—'} />
        <DetailRow label="City" value={p.city || '—'} />
        <DetailRow label="Age" value={p.age ?? '—'} />
        <DetailRow label="Emergency number" value={p.emergency_contact || '—'} />
      </dl>
    </section>
  );
}

export function ChangeDetailsNote() {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-background-warm bg-white/60 p-4 text-sm text-dark sm:flex-row sm:items-center sm:justify-between">
      <p>Something wrong or changed? For your safety, details are updated by our team. Send us the correction.</p>
      <a href={getWhatsAppLink(WHATSAPP_NUMBER, 'Hi! I need to update my details on my booking.')} target="_blank" rel="noopener noreferrer" className="shrink-0">
        <Button variant="outline" size="sm">Update on WhatsApp</Button>
      </a>
    </div>
  );
}

/* ---------- booking / waitlist detail ---------- */

function BookingDetail({ b, profile, updateProfile }: { b: MyBooking; profile: MyProfile; updateProfile: (patch: Partial<ProfileData>) => Promise<boolean> }) {
  const st = statusOf(b);
  const cancelled = isCancelled(b);
  const past = isPast(b);
  const balance = balanceOf(b);
  const total = Number(b.total_amount) || 0;
  return (
    <div className="space-y-5">
      <div className="flex gap-3">
        <Thumb src={b.cover_image} crop={b.cover_image_crop} alt={b.trip_title ?? ''} className="h-20 w-24 sm:h-24 sm:w-32" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5"><Pill tone={st.tone}>{st.label}</Pill><Countdown b={b} /></div>
          <p className="mt-1.5 font-display text-lg font-bold leading-snug text-dark">{b.trip_title ?? 'Ulaa trip'}</p>
          <p className="text-body text-dark-muted">{dateLine(b)}</p>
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
        {b.booking_id && <DetailRow label="Booking ID" value={<span className="inline-flex items-center gap-2">{b.booking_id}<CopyButton text={b.booking_id} label="Copy" toastText="Booking ID copied" /></span>} />}
        {(b.group_size ?? 0) > 1 && <DetailRow label="Group" value={`${b.group_size} travellers`} />}
        {total > 0 && <DetailRow label="Trip total" value={money(total)} />}
        <DetailRow label="Paid" value={money(b.amount_paid)} />
        {!cancelled && !past && balance > 0 && <DetailRow label="Balance" value={money(balance)} tone={isOverdue(b) ? 'danger' : undefined} />}
        {!cancelled && !past && balance > 0 && b.balance_due_date && (
          <DetailRow label="Balance due by" value={formatDate(b.balance_due_date, { month: 'short' })} tone={isOverdue(b) ? 'danger' : undefined} />
        )}
        {cancelled && b.cancelled_at && <DetailRow label="Cancelled on" value={formatDate(b.cancelled_at, { month: 'short' })} />}
        {cancelled && <DetailRow label="Refunded" value={money(b.refund_amount)} />}
        {!cancelled && !past && b.meeting_point && <DetailRow label="Meeting point" value={<span className="flex flex-col items-end gap-1.5">{b.meeting_point}<MapsLink place={b.meeting_point} /></span>} />}
        {!cancelled && !past && b.meeting_time && <DetailRow label="Meeting time" value={b.meeting_time} />}
      </dl>

      {isActiveUpcoming(b) && <DocsChecklist b={b} profile={profile} updateProfile={updateProfile} />}

      <div>
        <h4 className="mb-2 text-sm font-bold text-dark">Traveller details</h4>
        <dl className="divide-y divide-background-warm rounded-lg border border-background-warm px-3">
          <DetailRow label="Name" value={b.full_name} />
          <DetailRow label="Phone" value={b.phone || '—'} />
          <DetailRow label="Email" value={b.email || '—'} />
          <DetailRow label="City" value={b.city || '—'} />
          <DetailRow label="Age" value={b.age ?? '—'} />
          <DetailRow label="Emergency number" value={b.emergency_contact || '—'} />
        </dl>
      </div>

      {b.payments.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-bold text-dark">Payments</h4>
          <ul className="divide-y divide-background-warm rounded-lg border border-background-warm">
            {b.payments.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 px-3 py-2.5 text-body">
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
  const navigate = useNavigate();
  return (
    <div className="grid grid-cols-2 gap-2">
      {!cancelled && !past && balanceOf(b) > 0 && <div className="col-span-2"><PayBalanceButton b={b} /></div>}
      {isActiveUpcoming(b) && <div className="col-span-2"><DownloadButtons b={b} /></div>}
      {past && !cancelled && b.album_published && b.trip_slug && (
        <Link to={`/completed-trips/${b.trip_slug}`} className="col-span-2"><Button variant="primary" size="md" fullWidth>See the trip album</Button></Link>
      )}
      {!cancelled && !past && b.trip_kind === 'upcoming' && b.trip_status === 'published' && b.trip_slug && (
        <Link to={`/trips/${b.trip_slug}`} className="col-span-2"><Button variant="ghost" size="md" fullWidth>Open trip page</Button></Link>
      )}
      {past && !cancelled && (
        <div className="col-span-2">
          <Button variant="outline" size="md" fullWidth onClick={() => { setRebookPrefill(b); navigate('/trips'); }}>Book again with these details</Button>
        </div>
      )}
      <a href={getWhatsAppLink(WHATSAPP_NUMBER, `Hi! I need help with my booking${b.booking_id ? ` ${b.booking_id}` : ''}.`)} target="_blank" rel="noopener noreferrer" className="col-span-2">
        <Button variant="ghost" size="md" fullWidth>Need help? Chat with us</Button>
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
        <Thumb src={w.cover_image} crop={w.cover_image_crop} alt={w.trip_title ?? ''} className="h-20 w-24 sm:h-24 sm:w-32" />
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-snug text-dark">{w.trip_title ?? 'Ulaa trip'}</p>
          {w.start_date && <p className="text-body text-dark-muted">{formatDate(w.start_date, { month: 'short' })}</p>}
        </div>
      </div>
      <p className="text-body text-dark">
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

/** Bottom sheet on phones, dialog on desktop. */
export function DetailView({ selected, onClose, profile, updateProfile }: { selected: Selected; onClose: () => void; profile: MyProfile; updateProfile: (patch: Partial<ProfileData>) => Promise<boolean> }) {
  const phone = useIsPhone();
  const open = selected !== null;
  const title = selected?.kind === 'booking' ? 'Booking details' : 'Waitlist spot';
  const body = selected?.kind === 'booking' ? <BookingDetail b={selected.b} profile={profile} updateProfile={updateProfile} /> : selected ? <WaitlistDetail w={selected.w} /> : null;
  const actions = selected?.kind === 'booking' ? <BookingActions b={selected.b} /> : selected ? <WaitlistActions w={selected.w} /> : null;
  if (phone) return <BottomSheet open={open} onClose={onClose} title={title} footer={actions}>{body}</BottomSheet>;
  return <Modal isOpen={open} onClose={onClose} title={title} size="md" footer={actions}>{body}</Modal>;
}

/* ---------- shared states ---------- */

export function LoadingRows() {
  return (
    <div className="space-y-3" role="status" aria-label="Loading your trips">
      {[0, 1, 2].map((i) => (
        <div key={i} className="account-card flex animate-pulse gap-3 rounded-lg bg-white p-3 shadow-card sm:gap-4 sm:p-4">
          <div className="h-20 w-24 shrink-0 rounded-lg bg-background-warm sm:h-28 sm:w-40" />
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

/** Encouraging words for someone who has not joined a trip yet, with a way to start. */
export function MotivationCard({ k, browse = true, flat = false }: { k: MotivationKey; browse?: boolean; flat?: boolean }) {
  const m = MOTIVATION[k];
  if (flat) {
    return (
      <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true"><Compass size={20} weight="duotone" /></span>
        <div className="min-w-0">
          <p className="text-body font-bold text-dark">{m.title}</p>
          <p className="text-xs text-dark-muted">{m.text}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="account-card account-empty rounded-lg bg-white p-6 text-center shadow-card sm:p-10">
      <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true"><Compass size={24} weight="duotone" /></span>
      <p className="font-display text-lg font-bold text-dark">{m.title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-body text-dark-muted">{m.text}</p>
      {browse && <Link to="/trips" className="mt-4 inline-block"><Button variant="primary" size="md">Find your first trip</Button></Link>}
    </div>
  );
}

export function NothingAtAll({ tab = 'upcoming' }: { tab?: MotivationKey }) {
  return (
    <div className="account-empty space-y-3">
      <MotivationCard k={tab} />
      <p className="mx-auto max-w-md px-2 text-center text-xs text-dark-muted">
        Booked before? We couldn't find any bookings under this email. Sign in with the email you booked with, or{' '}
        <a href={getWhatsAppLink(WHATSAPP_NUMBER)} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">message us on WhatsApp</a> and we'll help.
      </p>
    </div>
  );
}

export function EmptyTab({ text, browse, motivate }: { text: string; browse?: boolean; motivate?: MotivationKey }) {
  if (motivate) return <MotivationCard k={motivate} />;
  return (
    <div className="account-card account-empty rounded-lg bg-white p-6 text-center shadow-card sm:p-10">
      <p className="text-body text-dark-muted">{text}</p>
      {browse && <Link to="/trips" className="mt-3 inline-block"><Button variant="primary" size="sm">Browse trips</Button></Link>}
    </div>
  );
}

export function DueAlert({ dueCount, overdueCount }: { dueCount: number; overdueCount: number }) {
  if (dueCount === 0) return null;
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${overdueCount > 0 ? 'border-danger-border bg-danger-bg text-danger-fg' : 'border-warning-border bg-warning-bg text-warning-fg'}`} role="status">
      <WarningCircle size={20} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>
        {overdueCount > 0
          ? `${overdueCount === 1 ? 'A balance payment is' : `${overdueCount} balance payments are`} overdue.`
          : `${dueCount === 1 ? 'You have a balance' : `You have ${dueCount} balances`} to pay before your trip.`}{' '}
        Open the booking to see the amount and due date.
      </p>
    </div>
  );
}
