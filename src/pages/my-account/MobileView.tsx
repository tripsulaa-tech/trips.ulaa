import { useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Bell, Camera, CaretLeft, CaretRight, Clock, ClockCounterClockwise, CreditCard, Headset, Heart, ListBullets,
  Prohibit, Question, UserCircle, UsersThree,
} from '@phosphor-icons/react';
import BottomSheet from '../../components/ui/BottomSheet';
import LoadErrorState from '../../components/ui/LoadErrorState';
import { AvatarEditor } from '../../components/ui/UserAvatar';
import { haptic } from '../../components/ui/haptics';
import { WHATSAPP_NUMBER } from '../../constants/site';
import { formatDate, getWhatsAppLink } from '../../utils/utils-index';
import type { MyBooking, MyWaitlistSpot } from '../../services/api/myBookings';
import { DEFAULT_NOTIFY } from '../../services/api/myProfile';
import {
  EMPTY_COPY, TAB_LABEL, balanceOf, dateLine, isActiveUpcoming, isCancelled, isInFuture,
  greetingName, isListTab, isOverdue, isPast, money, statusOf, type Tab, type ViewProps,
} from './helpers';
import {
  DownloadButtons, DueAlert, EmptyTab, LoadingRows, NothingAtAll, PayBalanceButton,
  Pill, Thumb,
} from './parts';
import { Countdown, MapsLink } from './extras';
import { ExtraTabBody } from './tabs';
import { actionClass } from './actionStyles';
import { BottomActions, TabHelpButton } from './TabHelp';

/* ---------- gestures ---------- */

const LONG_PRESS_MS = 450;
/** Phone screen titles; 'details' is "Manage profile" because "Profile" is the menu itself. */
const screenTitle = (t: Tab) => (t === 'details' ? 'Manage profile' : TAB_LABEL[t]);
const CHANNEL_LABEL = { whatsapp: 'WhatsApp', email: 'Email', both: 'Both' } as const;

/** Press and hold (about half a second) without moving: fires once and swallows the tap that follows. */
function useLongPress(onLong: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const clear = () => { window.clearTimeout(timer.current); origin.current = null; };
  return {
    onTouchStart: (e: TouchEvent) => {
      const t = e.touches[0];
      origin.current = { x: t.clientX, y: t.clientY };
      fired.current = false;
      timer.current = window.setTimeout(() => { fired.current = true; haptic('heavy'); onLong(); }, LONG_PRESS_MS);
    },
    onTouchMove: (e: TouchEvent) => {
      const o = origin.current;
      if (!o) return;
      const t = e.touches[0];
      if (Math.hypot(t.clientX - o.x, t.clientY - o.y) > 10) clear(); // it's a scroll, not a press
    },
    onTouchEnd: clear,
    onTouchCancel: clear,
    // Stops the phone's own "save / copy" menu from popping up over ours.
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClickCapture: (e: { preventDefault: () => void; stopPropagation: () => void }) => {
      if (fired.current) { fired.current = false; e.preventDefault(); e.stopPropagation(); }
    },
  };
}

/* ---------- rows ---------- */

/** Phone row: photo + summary (tap for details, press and hold for quick actions), then the action buttons. */
function BookingRow({ b, onOpen, onQuick }: { b: MyBooking; onOpen: () => void; onQuick: () => void }) {
  const st = statusOf(b);
  const cancelled = isCancelled(b);
  const past = isPast(b);
  const balance = balanceOf(b);
  const active = isActiveUpcoming(b);
  const press = useLongPress(onQuick);
  return (
    <article className="account-card rounded-lg bg-white p-3 shadow-card">
      <button
        type="button"
        onClick={onOpen}
        {...press}
        className="-m-1 flex w-[calc(100%+0.5rem)] select-none items-center gap-3 rounded-lg p-1 text-left transition-colors [-webkit-touch-callout:none] active:bg-background-warm/70 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        aria-label={`View ${b.trip_title ?? 'trip'} booking`}
      >
        <Thumb src={b.cover_image} crop={b.cover_image_crop} alt="" className="h-20 w-20" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5"><Pill tone={st.tone}>{st.label}</Pill>{active && <Countdown b={b} />}</div>
          <h3 className="mt-1.5 line-clamp-2 break-words font-display text-base font-bold leading-snug text-dark">{b.trip_title ?? 'Ulaa trip'}</h3>
          <p className="text-xs text-dark-muted">{dateLine(b)}</p>
          <p className="mt-1 text-body text-dark">
            {cancelled
              ? <>Refunded <span className="font-semibold">{money(b.refund_amount)}</span></>
              : past
                ? <>Paid <span className="font-semibold">{money(b.amount_paid)}</span></>
                : balance > 0
                  ? <><span className="font-semibold">{money(b.amount_paid)}</span> paid · <span className={`font-semibold ${isOverdue(b) ? 'text-danger-fg' : ''}`}>{money(balance)}</span> due</>
                  : <>Paid in full <span className="font-semibold">{money(b.amount_paid)}</span></>}
          </p>
        </div>
        <CaretRight size={18} className="shrink-0 text-dark-muted" aria-hidden="true" />
      </button>
      {active && (
        <div className="mt-3 space-y-2 border-t border-background-warm pt-3">
          {balance > 0 && (
            <>
              <p className={`text-xs ${isOverdue(b) ? 'font-semibold text-danger-fg' : 'text-dark-muted'}`}>
                {b.balance_due_date ? `${isOverdue(b) ? 'Was due' : 'Pay by'} ${formatDate(b.balance_due_date, { month: 'short' })}` : 'Balance pending'}
              </p>
              <PayBalanceButton b={b} />
            </>
          )}
          {b.meeting_point && (
            <div className="rounded-lg bg-background p-2.5">
              <p className="text-meta font-semibold uppercase tracking-wide text-dark-muted">Meeting point</p>
              <p className="break-words text-body font-medium text-dark">{b.meeting_point}{b.meeting_time ? ` · ${b.meeting_time}` : ''}</p>
              <MapsLink place={b.meeting_point} block />
            </div>
          )}
          <DownloadButtons b={b} />
        </div>
      )}
    </article>
  );
}

function WaitlistRow({ w, onOpen }: { w: MyWaitlistSpot; onOpen: () => void }) {
  const live = w.status === 'notified' && (!w.offer_expiry || isInFuture(w.offer_expiry));
  const passed = w.status === 'notified' && !live;
  return (
    <article className="account-card rounded-lg bg-white p-3 shadow-card">
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" aria-label={`View ${w.trip_title ?? 'trip'} waitlist spot`}>
        <Thumb src={w.cover_image} crop={w.cover_image_crop} alt="" className="h-20 w-20" />
        <div className="min-w-0 flex-1">
          {live ? <Pill tone="success">Seat available for you</Pill> : passed ? <Pill tone="warning">Offer time passed</Pill> : <Pill tone="info">On the waitlist</Pill>}
          <h3 className="mt-1.5 line-clamp-2 break-words font-display text-base font-bold leading-snug text-dark">{w.trip_title ?? 'Ulaa trip'}</h3>
          {w.start_date && <p className="text-xs text-dark-muted">{formatDate(w.start_date, { month: 'short' })}</p>}
          {!live && !passed && <p className="mt-1 text-body text-dark">Your place in the queue: <span className="font-semibold">{w.position}</span></p>}
        </div>
        <CaretRight size={18} className="shrink-0 text-dark-muted" aria-hidden="true" />
      </button>
    </article>
  );
}

/** What a long press on a trip opens: every action for it in one sheet. */
function QuickActions({ b, onClose, onOpen }: { b: MyBooking | null; onClose: () => void; onOpen: (b: MyBooking) => void }) {
  return (
    <BottomSheet open={b !== null} onClose={onClose} title={b?.trip_title ?? 'Booking'}>
      {b && (
        <div className="space-y-2 pb-1">
          {isActiveUpcoming(b) && balanceOf(b) > 0 && <PayBalanceButton b={b} />}
          <DownloadButtons b={b} />
          <button type="button" className={actionClass('tonal', { full: true })} onClick={() => { onClose(); onOpen(b); }}>
            View booking details
          </button>
          <a
            href={getWhatsAppLink(WHATSAPP_NUMBER, `Hi! I need help with my booking${b.booking_id ? ` ${b.booking_id}` : ''}.`)}
            target="_blank"
            rel="noopener noreferrer"
            className={actionClass('ghost', { full: true })}
          >
            Need help? Chat with us
          </a>
        </div>
      )}
    </BottomSheet>
  );
}

/* ---------- profile menu ---------- */

const ROW = 'flex min-h-[52px] w-full items-center gap-3 rounded-lg bg-white px-4 py-3 text-left shadow-card transition-colors active:bg-background-warm outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';

/** One menu line: icon, label, optional value, arrow. A link when `to` is given, else a button. */
function MenuRow({ icon, label, value, to, onClick }: { icon: ReactNode; label: string; value?: ReactNode; to?: string; onClick?: () => void }) {
  const body = (
    <>
      <span className="shrink-0 text-primary" aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-body font-semibold text-dark">{label}</span>
      {value !== undefined && <span className="shrink-0 text-xs text-dark-muted">{value}</span>}
      <CaretRight size={16} className="shrink-0 text-dark-muted" aria-hidden="true" />
    </>
  );
  return to
    ? <Link to={to} className={ROW}>{body}</Link>
    : <button type="button" onClick={() => { haptic('select'); onClick?.(); }} className={`${ROW} focus-visible:ring-2 focus-visible:ring-primary`}>{body}</button>;
}

function MenuGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-2 text-meta font-semibold uppercase tracking-wide text-dark-muted">{title}</h2>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function ProfileMenu({ p }: { p: ViewProps }) {
  const { user, data, failed, counts } = p;
  const name = greetingName(p.people, p.profile, user);
  const paid = (data?.bookings ?? []).filter((b) => !isCancelled(b)).reduce((sum, b) => sum + (Number(b.amount_paid) || 0), 0);
  const channel = { ...DEFAULT_NOTIFY, ...(p.profile.data.notify ?? {}) }.channel;
  const count = (t: Tab) => (data ? counts[t] : undefined);
  const open = (t: Tab) => () => p.setTab(t);
  const icon = { size: 20 };

  return (
    <>
      <h1 className="px-4 pb-3 pt-[max(env(safe-area-inset-top),1.5rem)] text-center font-display text-lg font-bold text-dark">Profile</h1>
      <div className="space-y-5 px-4">
        <div className="flex items-center gap-4 rounded-lg bg-white p-4 shadow-card">
          <AvatarEditor uid={user.id} name={name} save={(url) => p.updateProfile({ avatar_url: url })} className="h-16 w-16 text-lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-bold leading-tight text-dark">{name}</p>
            <p className="truncate text-xs text-dark-muted">{user.email}</p>
          </div>
        </div>

        {data && <DueAlert dueCount={p.dueSoon.length} overdueCount={p.overdueCount} />}
        {failed && <LoadErrorState what="your trips" onRetry={p.onRetry} />}

        <MenuGroup title="My trips">
          <MenuRow icon={<Clock {...icon} />} label="Upcoming trips" value={count('upcoming')} onClick={open('upcoming')} />
          <MenuRow icon={<ClockCounterClockwise {...icon} />} label="Past trips" value={count('past')} onClick={open('past')} />
          <MenuRow icon={<Prohibit {...icon} />} label="Cancelled bookings" value={count('cancelled')} onClick={open('cancelled')} />
          <MenuRow icon={<ListBullets {...icon} />} label="Waitlist" value={count('waitlist')} onClick={open('waitlist')} />
        </MenuGroup>

        <MenuGroup title="Account">
          <MenuRow icon={<UserCircle {...icon} />} label="Manage profile" onClick={open('details')} />
          <MenuRow icon={<UsersThree {...icon} />} label="Saved travellers" value={count('travellers')} onClick={open('travellers')} />
          <MenuRow icon={<CreditCard {...icon} />} label="Payments" value={data ? `${money(paid)} paid` : undefined} onClick={open('payments')} />
          <MenuRow icon={<Camera {...icon} />} label="Trip photos" value={count('photos')} onClick={open('photos')} />
          <MenuRow icon={<Bell {...icon} />} label="Notifications" value={CHANNEL_LABEL[channel]} onClick={open('notifications')} />
        </MenuGroup>

        <MenuGroup title="Support">
          <MenuRow icon={<Question {...icon} />} label="How My Account works" onClick={p.onShowGuide} />
          <MenuRow icon={<Headset {...icon} />} label="Contact us" to="/contact" />
          <MenuRow icon={<Heart {...icon} />} label="About us" to="/about" />
        </MenuGroup>
      </div>
    </>
  );
}

/* ---------- page ---------- */

export default function MobileView(p: ViewProps) {
  const { data, failed, tab, atMenu } = p;
  const [quick, setQuick] = useState<MyBooking | null>(null);

  if (atMenu) {
    return (
      <section className="bg-background pb-12">
        <ProfileMenu p={p} />
        {/* Bottom of the screen: sign out */}
        <BottomActions onSignOut={p.signOut} />
      </section>
    );
  }

  return (
    <section className="min-h-screen bg-white pb-12">
      {/* Back bar: every section returns to the Profile menu */}
      <div className="sticky top-0 z-10 flex items-center gap-2 bg-white px-4 pb-2 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <button type="button" onClick={p.toMenu} aria-label="Back to Profile" className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-dark outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
          <CaretLeft size={20} weight="bold" aria-hidden="true" />
        </button>
        <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold text-dark">{screenTitle(tab)}</h1>
        <TabHelpButton tab={tab} onFullTour={p.onShowGuide} />
      </div>

      {/* Only the chosen section: no filter tiles, no swiping to other sections */}
      <motion.div
        key={tab}
        initial={{ opacity: 0, x: 14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="account-flat min-h-[55vh] space-y-3 px-4 pt-1"
      >
        {tab === 'upcoming' && data && <DueAlert dueCount={p.dueSoon.length} overdueCount={p.overdueCount} />}
        {failed && <LoadErrorState what="your trips" onRetry={p.onRetry} />}
        {!data && !failed && <LoadingRows />}
        {p.nothingAtAll && isListTab(tab) && <NothingAtAll tab={tab} />}

        {data && !isListTab(tab) && <ExtraTabBody {...p} phone />}

        {data && !p.nothingAtAll && isListTab(tab) && p.counts[tab] === 0 && <EmptyTab text={EMPTY_COPY[tab]} browse={tab === 'upcoming'} motivate={p.bookings.length === 0 ? tab : undefined} />}
        {(tab === 'upcoming' || tab === 'past' || tab === 'cancelled') && p.lists[tab].map((b) => (
          <BookingRow key={b.id} b={b} onOpen={() => p.onOpen({ kind: 'booking', b })} onQuick={() => setQuick(b)} />
        ))}
        {tab === 'waitlist' && p.waitlist.map((w) => <WaitlistRow key={w.id} w={w} onOpen={() => p.onOpen({ kind: 'waitlist', w })} />)}

      </motion.div>

      <QuickActions b={quick} onClose={() => setQuick(null)} onOpen={(b) => p.onOpen({ kind: 'booking', b })} />
    </section>
  );
}
