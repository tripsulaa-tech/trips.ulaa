import { AvatarEditor } from '../../components/ui/UserAvatar';
import { Bell, Camera, CaretRight, Clock, ClockCounterClockwise, CreditCard, Gift, IdentificationBadge, ListBullets, Prohibit, SignOut, UsersThree } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import Button from '../../components/ui/Button';
import LoadErrorState from '../../components/ui/LoadErrorState';
import { WHATSAPP_NUMBER } from '../../constants/site';
import { formatDate, getWhatsAppLink } from '../../utils/utils-index';
import type { MyBooking, MyWaitlistSpot } from '../../services/api/myBookings';
import {
  COUNTED_TABS, EMPTY_COPY, TAB_LABEL, TAB_ORDER, balanceOf, dateLine, isActiveUpcoming, isCancelled, isInFuture,
  greetingName, isListTab, isOverdue, isPast, money, statusOf, type Tab, type ViewProps,
} from './helpers';
import {
  DownloadButtons, DueAlert, EmptyTab, LoadingRows, NothingAtAll, PayBalanceButton,
  Pill, ProgressBar, Thumb,
} from './parts';
import { CopyButton, Countdown, MapsLink } from './extras';
import { ExtraTabBody } from './tabs';
import { TabHelpButton } from './TabHelp';

const TAB_ICON: Record<Tab, ReactNode> = {
  upcoming: <Clock size={18} aria-hidden="true" />,
  past: <ClockCounterClockwise size={18} aria-hidden="true" />,
  cancelled: <Prohibit size={18} aria-hidden="true" />,
  waitlist: <ListBullets size={18} aria-hidden="true" />,
  payments: <CreditCard size={18} aria-hidden="true" />,
  photos: <Camera size={18} aria-hidden="true" />,
  travellers: <UsersThree size={18} aria-hidden="true" />,
  rewards: <Gift size={18} aria-hidden="true" />,
  details: <IdentificationBadge size={18} aria-hidden="true" />,
  notifications: <Bell size={18} aria-hidden="true" />,
};

const HEADING: Record<Tab, string> = {
  upcoming: 'Upcoming trips',
  past: 'Past trips',
  cancelled: 'Cancelled bookings',
  waitlist: 'Waitlist',
  payments: 'Payments and receipts',
  photos: 'Trip photos',
  travellers: 'Saved travellers',
  rewards: 'Refer and earn',
  details: 'Profile and settings',
  notifications: 'Notifications',
};

function Meta({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-dark-muted">{label}</p>
      <p className="truncate text-sm font-medium text-dark">{value}</p>
    </div>
  );
}

/** Desktop order card: a grey header strip with the key facts, then photo, summary and a column of actions. */
function BookingCard({ b, onOpen }: { b: MyBooking; onOpen: () => void }) {
  const st = statusOf(b);
  const cancelled = isCancelled(b);
  const past = isPast(b);
  const balance = balanceOf(b);
  const total = Number(b.total_amount) || 0;
  return (
    <article className="overflow-hidden rounded-lg bg-white shadow-card">
      <div className="flex items-center gap-8 border-b border-background-warm bg-background-warm/50 px-6 py-3">
        <Meta label="Trip date" value={b.start_date ? formatDate(b.start_date, { month: 'short' }) : 'To be confirmed'} />
        <Meta label="Trip total" value={total > 0 ? money(total) : '—'} />
        {b.booking_id && <Meta label="Booking ID" value={<span className="inline-flex items-center gap-2">{b.booking_id}<CopyButton text={b.booking_id} label="Copy" toastText="Booking ID copied" /></span>} />}
        {(b.group_size ?? 0) > 1 && <Meta label="Group" value={`${b.group_size} travellers`} />}
        <div className="ml-auto flex items-center gap-2"><Countdown b={b} /><Pill tone={st.tone}>{st.label}</Pill></div>
      </div>
      <div className="flex gap-6 p-6">
        <button type="button" onClick={onOpen} className="shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" aria-label={`View ${b.trip_title ?? 'trip'} booking`}>
          <Thumb src={b.cover_image} crop={b.cover_image_crop} alt="" className="h-32 w-48" />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-xl font-bold text-dark">
            <button type="button" onClick={onOpen} className="text-left hover:text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">{b.trip_title ?? 'Ulaa trip'}</button>
          </h3>
          <p className="mt-0.5 text-body text-dark-muted">{dateLine(b)}{b.destination ? ` · ${b.destination}` : ''}</p>

          {cancelled ? (
            <p className="mt-3 text-body text-dark">
              Cancelled{b.cancelled_at ? ` on ${formatDate(b.cancelled_at, { month: 'short' })}` : ''} · Refunded <span className="font-semibold">{money(b.refund_amount)}</span>
            </p>
          ) : (
            <div className="mt-3 max-w-md">
              <div className="mb-1.5 flex justify-between text-sm">
                <span className="font-semibold text-dark">{money(b.amount_paid)} paid</span>
                {!past && balance > 0
                  ? <span className={isOverdue(b) ? 'font-semibold text-danger-fg' : 'text-dark-muted'}>{money(balance)} due{b.balance_due_date ? ` by ${formatDate(b.balance_due_date, { month: 'short' })}` : ''}</span>
                  : total > 0 && <span className="text-dark-muted">of {money(total)}</span>}
              </div>
              {total > 0 && <ProgressBar paid={Number(b.amount_paid) || 0} total={total} />}
            </div>
          )}
          {isActiveUpcoming(b) && b.meeting_point && (
            <p className="mt-3 flex items-center gap-2 text-body text-dark"><span className="min-w-0 truncate"><span className="font-semibold">Meeting point:</span> {b.meeting_point}{b.meeting_time ? ` · ${b.meeting_time}` : ''}</span><MapsLink place={b.meeting_point} /></p>
          )}
        </div>
        <div className="flex w-52 shrink-0 flex-col gap-2">
          <PayBalanceButton b={b} />
          <DownloadButtons b={b} stack />
          <Button variant="ghost" size="sm" onClick={onOpen}>View details <CaretRight size={14} aria-hidden="true" /></Button>
        </div>
      </div>
    </article>
  );
}

function WaitlistCard({ w, onOpen }: { w: MyWaitlistSpot; onOpen: () => void }) {
  const live = w.status === 'notified' && (!w.offer_expiry || isInFuture(w.offer_expiry));
  const passed = w.status === 'notified' && !live;
  return (
    <article className="flex items-center gap-6 rounded-lg bg-white p-6 shadow-card">
      <Thumb src={w.cover_image} crop={w.cover_image_crop} alt="" className="h-28 w-44" />
      <div className="min-w-0 flex-1">
        {live ? <Pill tone="success">Seat available for you</Pill> : passed ? <Pill tone="warning">Offer time passed</Pill> : <Pill tone="info">On the waitlist</Pill>}
        <h3 className="mt-1.5 truncate font-display text-xl font-bold text-dark">{w.trip_title ?? 'Ulaa trip'}</h3>
        {w.start_date && <p className="text-body text-dark-muted">{formatDate(w.start_date, { month: 'short' })}</p>}
        {!live && !passed && <p className="mt-2 text-body text-dark">Your place in the queue: <span className="font-semibold">{w.position}</span></p>}
      </div>
      <div className="flex w-52 shrink-0 flex-col gap-2">
        {(live || passed) && (
          <a href={getWhatsAppLink(WHATSAPP_NUMBER, `Hi! About my waitlist spot for ${w.trip_title ?? 'the trip'}.`)} target="_blank" rel="noopener noreferrer">
            <Button variant="primary" size="sm" fullWidth>Message us</Button>
          </a>
        )}
        <Button variant="ghost" size="sm" onClick={onOpen}>View details <CaretRight size={14} aria-hidden="true" /></Button>
      </div>
    </article>
  );
}

export default function DesktopView(p: ViewProps) {
  const { user, data, failed, tab } = p;
  const name = greetingName(p.people, p.profile, user);

  return (
    <section className="bg-background px-8 pb-20 pt-32 xl:px-12">
      <div className="mx-auto grid max-w-[1320px] grid-cols-[272px_minmax(0,1fr)] gap-8">
        <aside className="sticky top-28 space-y-4 self-start">
          <div className="rounded-lg bg-white p-5 shadow-card">
            <div className="flex items-center gap-3">
              <AvatarEditor uid={user.id} name={name} save={(url) => p.updateProfile({ avatar_url: url })} className="h-14 w-14 text-lg" />
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-bold text-dark">{name}</p>
                <p className="truncate text-xs text-dark-muted">{user.email}</p>
              </div>
            </div>
          </div>
          <nav className="rounded-lg bg-white p-2 shadow-card" aria-label="My trips">
            {TAB_ORDER.map((t) => (
              <button
                key={t}
                type="button"
                aria-current={tab === t ? 'page' : undefined}
                onClick={() => p.setTab(t)}
                className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-button font-medium transition-colors ${tab === t ? 'bg-primary text-white' : 'text-dark hover:bg-background-warm'}`}
              >
                {TAB_ICON[t]}
                <span className="flex-1">{TAB_LABEL[t]}</span>
                {COUNTED_TABS.includes(t) && (
                  <span className={`inline-flex h-5 min-w-[22px] items-center justify-center rounded-md px-1.5 text-xs font-semibold ${tab === t ? 'bg-white/25 text-white' : 'bg-background-warm text-dark-muted'}`}>{p.counts[t]}</span>
                )}
              </button>
            ))}
          </nav>
          <div className="space-y-2 rounded-lg bg-white p-4 shadow-card">
            <a href={getWhatsAppLink(WHATSAPP_NUMBER, p.whatsAppMessage)} target="_blank" rel="noopener noreferrer" className="block"><Button variant="outline" size="sm" fullWidth>Message us on WhatsApp</Button></a>
            <Button variant="ghost" size="sm" fullWidth onClick={p.signOut}><SignOut size={16} aria-hidden="true" /> Sign out</Button>
          </div>
        </aside>

        <main className="min-w-0 space-y-4">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl font-bold text-dark">{HEADING[tab]}</h1>
            <TabHelpButton tab={tab} onFullTour={p.onShowGuide} />
          </div>

          {tab === 'upcoming' && data && <DueAlert dueCount={p.dueSoon.length} overdueCount={p.overdueCount} />}
          {failed && <LoadErrorState what="your trips" onRetry={p.onRetry} />}
          {!data && !failed && <LoadingRows />}
          {p.nothingAtAll && isListTab(tab) && <NothingAtAll tab={tab} />}

          {data && !isListTab(tab) && <ExtraTabBody {...p} />}

          {data && !p.nothingAtAll && isListTab(tab) && p.counts[tab] === 0 && <EmptyTab text={EMPTY_COPY[tab]} browse={tab === 'upcoming'} motivate={p.bookings.length === 0 ? tab : undefined} />}
          {(tab === 'upcoming' || tab === 'past' || tab === 'cancelled') && p.lists[tab].map((b) => <BookingCard key={b.id} b={b} onOpen={() => p.onOpen({ kind: 'booking', b })} />)}
          {tab === 'waitlist' && p.waitlist.map((w) => <WaitlistCard key={w.id} w={w} onOpen={() => p.onOpen({ kind: 'waitlist', w })} />)}
        </main>
      </div>
    </section>
  );
}
