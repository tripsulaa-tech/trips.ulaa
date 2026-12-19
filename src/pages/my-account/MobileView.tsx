import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import { motion } from 'framer-motion';
import { CaretRight } from '@phosphor-icons/react';
import BottomSheet from '../../components/ui/BottomSheet';
import LoadErrorState from '../../components/ui/LoadErrorState';
import { haptic } from '../../components/ui/haptics';
import { WHATSAPP_NUMBER } from '../../constants/site';
import { formatDate, getWhatsAppLink } from '../../utils/utils-index';
import type { MyBooking, MyWaitlistSpot } from '../../services/api/myBookings';
import {
  COUNTED_TABS, EMPTY_COPY, TAB_LABEL, TAB_ORDER, balanceOf, dateLine, initialsOf, isActiveUpcoming, isCancelled, isInFuture,
  isListTab, isOverdue, isPast, money, statusOf, type Tab, type ViewProps,
} from './helpers';
import {
  DownloadButtons, DueAlert, EmptyTab, LoadingRows, NothingAtAll, PayBalanceButton,
  Pill, Thumb,
} from './parts';
import { Countdown, MapsLink } from './extras';
import { ExtraTabBody } from './tabs';
import { actionClass } from './actionStyles';

/* ---------- gestures ---------- */

const LONG_PRESS_MS = 450;
const SWIPE_MIN_PX = 70;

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

/** Swipe left / right on the list to move to the next / previous tab. */
function useSwipeTabs(tab: Tab, setTab: (t: Tab) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: TouchEvent) => { const t = e.touches[0]; start.current = { x: t.clientX, y: t.clientY }; },
    onTouchEnd: (e: TouchEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.6) return; // too short, or mostly vertical
      const next = TAB_ORDER[TAB_ORDER.indexOf(tab) + (dx < 0 ? 1 : -1)];
      if (next) { haptic('select'); setTab(next); }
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
    <article className="rounded-xl bg-white p-3 shadow-card">
      <button
        type="button"
        onClick={onOpen}
        {...press}
        className="-m-1 flex w-[calc(100%+0.5rem)] select-none items-center gap-3 rounded-lg p-1 text-left transition-colors [-webkit-touch-callout:none] active:bg-background-warm/70"
        aria-label={`View ${b.trip_title ?? 'trip'} booking`}
      >
        <Thumb src={b.cover_image} crop={b.cover_image_crop} alt="" className="h-20 w-20" />
        <div className="min-w-0 flex-1">
          <Pill tone={st.tone}>{st.label}</Pill>
          <h3 className="mt-1.5 truncate font-display text-base font-bold text-dark">{b.trip_title ?? 'Ulaa trip'}</h3>
          <p className="text-xs text-dark-muted">{dateLine(b)}</p>
          {active && <div className="mt-1"><Countdown b={b} /></div>}
          <p className="mt-1 text-sm text-dark">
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
            <div className="flex items-center justify-between gap-2 text-xs text-dark">
              <span className="min-w-0 truncate"><span className="font-semibold">Meet:</span> {b.meeting_point}{b.meeting_time ? ` · ${b.meeting_time}` : ''}</span>
              <MapsLink place={b.meeting_point} />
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
    <article className="rounded-xl bg-white p-3 shadow-card">
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 text-left" aria-label={`View ${w.trip_title ?? 'trip'} waitlist spot`}>
        <Thumb src={w.cover_image} crop={w.cover_image_crop} alt="" className="h-20 w-20" />
        <div className="min-w-0 flex-1">
          {live ? <Pill tone="success">Seat available for you</Pill> : passed ? <Pill tone="warning">Offer time passed</Pill> : <Pill tone="info">On the waitlist</Pill>}
          <h3 className="mt-1.5 truncate font-display text-base font-bold text-dark">{w.trip_title ?? 'Ulaa trip'}</h3>
          {w.start_date && <p className="text-xs text-dark-muted">{formatDate(w.start_date, { month: 'short' })}</p>}
          {!live && !passed && <p className="mt-1 text-sm text-dark">Your place in the queue: <span className="font-semibold">{w.position}</span></p>}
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
      <p className="truncate text-2xs font-medium uppercase tracking-wide text-white/65">{label}</p>
    </div>
  );
}

export default function MobileView(p: ViewProps) {
  const { user, data, failed, tab } = p;
  const name = p.people[0]?.full_name ?? user.email ?? 'Traveller';
  const swipe = useSwipeTabs(tab, p.setTab);
  const [quick, setQuick] = useState<MyBooking | null>(null);

  // Filter chips: keep the chosen one in view, and show a fade while more chips are hidden to the right.
  const scroller = useRef<HTMLDivElement>(null);
  const chipRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  const [moreRight, setMoreRight] = useState(false);
  const measure = useCallback(() => {
    const el = scroller.current;
    if (el) setMoreRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, p.counts]);
  useEffect(() => {
    chipRefs.current[tab]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [tab]);

  const live = (data?.bookings ?? []).filter((b) => !isCancelled(b));
  const totalPaid = live.reduce((sum, b) => sum + (Number(b.amount_paid) || 0), 0);
  const hasUpcoming = p.lists.upcoming.length > 0;

  return (
    <section className="bg-background pb-12">
      {/* Dark brown profile header (sits under the matching dark brown navbar) */}
      <div className="bg-footer px-4 pb-5 pt-24 text-white" data-header-theme="dark">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary font-display text-base font-bold text-white ring-2 ring-white/25" aria-hidden="true">{initialsOf(name)}</span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-lg font-bold leading-tight text-white">Hi, {name.split(' ')[0]}</h1>
            <p className="truncate text-xs text-white/70">{user.email}</p>
          </div>
          <button type="button" onClick={p.signOut} className={`${actionClass('onDark')} !h-10`}>Sign out</button>
        </div>
        {data && !p.nothingAtAll && (
          <div className="mt-4 flex divide-x divide-white/15 rounded-xl bg-white/10 py-2.5">
            <Stat label="Upcoming" value={p.counts.upcoming} />
            <Stat label="Travelled" value={p.counts.past} />
            <Stat label="Paid so far" value={money(totalPaid)} />
          </div>
        )}
      </div>

      {/* Sticky filter chips */}
      {!failed && (
        <div className="sticky top-20 z-10 bg-background/95 py-2.5 shadow-[0_1px_0_rgba(0,0,0,0.05)] backdrop-blur">
          <div className="relative">
            <div
              ref={scroller}
              onScroll={measure}
              className="touch-pan-x snap-x overflow-x-auto overscroll-x-contain scroll-px-4 px-4 scrollbar-hide"
              role="group"
              aria-label="Filter your trips"
            >
              <div className="flex w-max gap-2 pr-6">
                {TAB_ORDER.map((t) => (
                  <button
                    key={t}
                    ref={(el) => { chipRefs.current[t] = el; }}
                    type="button"
                    aria-pressed={tab === t}
                    onClick={() => p.setTab(t)}
                    className={`flex h-10 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-button font-medium transition-colors ${tab === t ? 'bg-primary text-white' : 'bg-white text-dark shadow-card'}`}
                  >
                    {TAB_LABEL[t]}
                    {COUNTED_TABS.includes(t) && (
                      <span className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-2xs font-semibold ${tab === t ? 'bg-white/25 text-white' : 'bg-background-warm text-dark-muted'}`}>{p.counts[t]}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            {moreRight && (
              <span className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background via-background/80 to-transparent" aria-hidden="true" />
            )}
          </div>
        </div>
      )}

      {/* Swipe anywhere on the list to change tab */}
      <motion.div
        key={tab}
        initial={{ opacity: 0, x: 14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="min-h-[55vh] space-y-3 px-4 pt-3"
        {...swipe}
      >
        {tab === 'upcoming' && data && <DueAlert dueCount={p.dueSoon.length} overdueCount={p.overdueCount} />}
        {failed && <LoadErrorState what="your trips" onRetry={p.onRetry} />}
        {!data && !failed && <LoadingRows />}
        {p.nothingAtAll && isListTab(tab) && <NothingAtAll />}

        {data && !isListTab(tab) && <ExtraTabBody {...p} />}

        {data && !p.nothingAtAll && isListTab(tab) && p.counts[tab] === 0 && <EmptyTab text={EMPTY_COPY[tab]} browse={tab === 'upcoming'} />}
        {(tab === 'upcoming' || tab === 'past' || tab === 'cancelled') && p.lists[tab].map((b) => (
          <BookingRow key={b.id} b={b} onOpen={() => p.onOpen({ kind: 'booking', b })} onQuick={() => setQuick(b)} />
        ))}
        {tab === 'waitlist' && p.waitlist.map((w) => <WaitlistRow key={w.id} w={w} onOpen={() => p.onOpen({ kind: 'waitlist', w })} />)}

        {tab === 'upcoming' && hasUpcoming && (
          <p className="pt-1 text-center text-2xs text-dark-muted">Press and hold a trip for quick actions · swipe to switch tabs</p>
        )}
      </motion.div>

      <QuickActions b={quick} onClose={() => setQuick(null)} onOpen={(b) => p.onOpen({ kind: 'booking', b })} />
    </section>
  );
}
