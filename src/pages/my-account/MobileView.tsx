import { useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { motion } from 'framer-motion';
import { Camera, CaretLeft, CaretRight, CreditCard, IdentificationBadge, UsersThree } from '@phosphor-icons/react';
import BottomSheet from '../../components/ui/BottomSheet';
import LoadErrorState from '../../components/ui/LoadErrorState';
import { AvatarEditor } from '../../components/ui/UserAvatar';
import { haptic } from '../../components/ui/haptics';
import { WHATSAPP_NUMBER } from '../../constants/site';
import { formatDate, getWhatsAppLink } from '../../utils/utils-index';
import type { MyBooking, MyWaitlistSpot } from '../../services/api/myBookings';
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
const SWIPE_MIN_PX = 70;
const LIST_TABS: Tab[] = ['upcoming', 'past', 'cancelled', 'waitlist'];
const MORE_TABS: { id: Tab; icon: ReactNode }[] = [
  { id: 'payments', icon: <CreditCard size={22} aria-hidden="true" /> },
  { id: 'photos', icon: <Camera size={22} aria-hidden="true" /> },
  { id: 'travellers', icon: <UsersThree size={22} aria-hidden="true" /> },
  { id: 'details', icon: <IdentificationBadge size={22} aria-hidden="true" /> },
];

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

/** Swipe left / right to move to the next / previous tab. The trip lists swipe among themselves; Payments, Photos, Travellers and Profile swipe among themselves. */
function useSwipeTabs(tab: Tab, setTab: (t: Tab) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => {
      // Don't treat dragging inside a field or a switch as a swipe.
      if ((e.target as HTMLElement).closest('input, textarea, select, [role="switch"]')) { start.current = null; return; }
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY };
    },
    onTouchEnd: (e: TouchEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.6) return; // too short, or mostly vertical
      const group = LIST_TABS.includes(tab) ? LIST_TABS : MORE_TABS.map((m) => m.id);
      const at = group.indexOf(tab);
      if (at < 0) return;
      const next = group[at + (dx < 0 ? 1 : -1)];
      if (next) { haptic('select'); setTab(next); window.scrollTo({ top: 0 }); }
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
    <article className="rounded-lg bg-white p-3 shadow-card">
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
    <article className="rounded-lg bg-white p-3 shadow-card">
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

/* ---------- page ---------- */

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0 flex-1 px-2 text-center">
      <p className="truncate font-display text-lg font-bold leading-tight text-white">{value}</p>
      <p className="truncate text-meta font-medium uppercase tracking-wide text-white/65">{label}</p>
    </div>
  );
}

export default function MobileView(p: ViewProps) {
  const { user, data, failed, tab } = p;
  const name = greetingName(p.people, p.profile, user);
  const swipe = useSwipeTabs(tab, p.setTab);
  const [quick, setQuick] = useState<MyBooking | null>(null);

  const isList = isListTab(tab);
  const live = (data?.bookings ?? []).filter((b) => !isCancelled(b));
  const totalPaid = live.reduce((sum, b) => sum + (Number(b.amount_paid) || 0), 0);
  const hasUpcoming = p.lists.upcoming.length > 0;

  return (
    <section className="bg-background pb-12">
      {/* Dark brown profile header: photo, name, email and totals. The Ulaa header is hidden on this page on phones. */}
      <div className="bg-footer px-4 pb-5 pt-[max(env(safe-area-inset-top),2rem)] text-white" data-header-theme="dark">
        <div className="flex items-center gap-3">
          <AvatarEditor uid={user.id} name={name} save={(url) => p.updateProfile({ avatar_url: url })} className="h-14 w-14 text-lg ring-2 ring-white/25" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-lg font-bold leading-tight text-white">Hi, {name.split(' ')[0]}</h1>
            <p className="truncate text-xs text-white/70">{user.email}</p>
          </div>
        </div>
        {data && !p.nothingAtAll && (
          <div className="mt-4 flex divide-x divide-white/15 rounded-lg bg-white/10 py-2.5">
            <Stat label="Upcoming" value={p.counts.upcoming} />
            <Stat label="Travelled" value={p.counts.past} />
            <Stat label="Paid so far" value={money(totalPaid)} />
          </div>
        )}
      </div>

      {/* Quick links: big tap targets for everything that is not a trip list */}
      {isList && !failed && (
        <div className="grid grid-cols-4 gap-2 px-4 pt-4">
          {MORE_TABS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => { haptic('select'); p.setTab(m.id); window.scrollTo({ top: 0 }); }}
              className="flex min-w-0 flex-col items-center gap-1.5 rounded-lg bg-white px-1 py-3 text-primary shadow-card active:bg-background-warm outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {m.icon}
              <span className="w-full text-center text-xs font-semibold leading-tight text-dark">{m.id === 'details' ? 'Profile' : TAB_LABEL[m.id]}</span>
            </button>
          ))}
        </div>
      )}

      {/* Trip filter: four equal tiles, no sideways scrolling */}
      {isList && !failed && (
        <div className="sticky top-0 z-10 bg-background/95 px-4 pb-3 pt-2 backdrop-blur" role="group" aria-label="Filter your trips">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-dark">{tab === 'upcoming' ? 'Upcoming trips' : tab === 'past' ? 'Past trips' : tab === 'cancelled' ? 'Cancelled bookings' : 'Waitlist'}</h2>
            <TabHelpButton tab={tab} onFullTour={p.onShowGuide} className="-mr-1.5" />
          </div>
          <div className="grid grid-cols-4 gap-2">
            {LIST_TABS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tab === t}
                onClick={() => p.setTab(t)}
                className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 flex h-14 min-w-0 flex-col items-center justify-center rounded-lg transition-colors ${tab === t ? 'bg-primary text-white' : 'bg-white text-dark shadow-card'}`}
              >
                <span className="text-lg font-bold leading-none">{p.counts[t]}</span>
                <span className="mt-1 text-xs font-medium leading-none">{TAB_LABEL[t]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Back bar for Payments, Photos, Travellers and Profile */}
      {!isList && (
        <div className="sticky top-0 z-10 flex items-center gap-2 bg-background/95 px-4 py-3 backdrop-blur">
          <button type="button" onClick={() => p.setTab('upcoming')} className="flex h-10 items-center gap-1 rounded-md border-2 border-primary bg-white px-3 text-sm font-button font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px]">
            <CaretLeft size={16} aria-hidden="true" /> My trips
          </button>
          <h2 className="min-w-0 flex-1 truncate font-display text-lg font-bold text-dark">{tab === 'details' ? 'Profile' : TAB_LABEL[tab]}</h2>
          <TabHelpButton tab={tab} onFullTour={p.onShowGuide} />
          {/* Four dots: where you are among Payments, Photos, Travellers and Profile (swipe or tap to move) */}
          <div className="flex shrink-0 items-center" role="group" aria-label="Switch section">
            {MORE_TABS.map((m) => (
              <button key={m.id} type="button" onClick={() => { haptic('select'); p.setTab(m.id); }} aria-label={m.id === 'details' ? 'Profile' : TAB_LABEL[m.id]} aria-current={tab === m.id} className="flex h-8 w-5 items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] min-w-[44px]">
                <span className={`h-1.5 rounded-full transition-all ${tab === m.id ? 'w-4 bg-primary' : 'w-1.5 bg-dark-muted/30'}`} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Swipe anywhere on the page to change tab */}
      <motion.div
        key={tab}
        initial={{ opacity: 0, x: 14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="min-h-[55vh] space-y-3 px-4 pt-1"
        {...swipe}
      >
        {tab === 'upcoming' && data && <DueAlert dueCount={p.dueSoon.length} overdueCount={p.overdueCount} />}
        {failed && <LoadErrorState what="your trips" onRetry={p.onRetry} />}
        {!data && !failed && <LoadingRows />}
        {p.nothingAtAll && isListTab(tab) && <NothingAtAll tab={tab} />}

        {data && !isListTab(tab) && <ExtraTabBody {...p} />}

        {data && !p.nothingAtAll && isListTab(tab) && p.counts[tab] === 0 && <EmptyTab text={EMPTY_COPY[tab]} browse={tab === 'upcoming'} motivate={p.bookings.length === 0 ? tab : undefined} />}
        {(tab === 'upcoming' || tab === 'past' || tab === 'cancelled') && p.lists[tab].map((b) => (
          <BookingRow key={b.id} b={b} onOpen={() => p.onOpen({ kind: 'booking', b })} onQuick={() => setQuick(b)} />
        ))}
        {tab === 'waitlist' && p.waitlist.map((w) => <WaitlistRow key={w.id} w={w} onOpen={() => p.onOpen({ kind: 'waitlist', w })} />)}

        {!isList && data && (
          <p className="pt-1 text-center text-meta text-dark-muted">Swipe left or right to switch between Payments, Photos, Travellers and Profile</p>
        )}
        {tab === 'upcoming' && hasUpcoming && (
          <p className="pt-1 text-center text-meta text-dark-muted">Press and hold a trip for quick actions · swipe to switch tabs</p>
        )}
      </motion.div>

      {/* Bottom of the screen: ask us on WhatsApp (message depends on the open tab) and sign out */}
      <BottomActions whatsAppMessage={p.whatsAppMessage} onSignOut={p.signOut} />

      <QuickActions b={quick} onClose={() => setQuick(null)} onOpen={(b) => p.onOpen({ kind: 'booking', b })} />
    </section>
  );
}
