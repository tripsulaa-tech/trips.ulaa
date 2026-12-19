import { CaretRight } from '@phosphor-icons/react';
import Button from '../../components/ui/Button';
import LoadErrorState from '../../components/ui/LoadErrorState';
import { formatDate } from '../../utils/utils-index';
import type { MyBooking, MyWaitlistSpot } from '../../services/api/myBookings';
import {
  EMPTY_COPY, TAB_LABEL, TAB_ORDER, balanceOf, dateLine, initialsOf, isActiveUpcoming, isCancelled, isInFuture,
  isOverdue, isPast, money, statusOf, type ViewProps,
} from './helpers';
import {
  ChangeDetailsNote, DownloadButtons, DueAlert, EmptyTab, LoadingRows, NothingAtAll, PayBalanceButton,
  PersonCard, Pill, Thumb,
} from './parts';

/** Phone row: small photo, status, one summary line, then big thumb-friendly buttons underneath. */
function BookingRow({ b, onOpen }: { b: MyBooking; onOpen: () => void }) {
  const st = statusOf(b);
  const cancelled = isCancelled(b);
  const past = isPast(b);
  const balance = balanceOf(b);
  const active = isActiveUpcoming(b);
  return (
    <article className="rounded-xl bg-white p-3 shadow-card">
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 text-left" aria-label={`View ${b.trip_title ?? 'trip'} booking`}>
        <Thumb src={b.cover_image} crop={b.cover_image_crop} alt="" className="h-20 w-20" />
        <div className="min-w-0 flex-1">
          <Pill tone={st.tone}>{st.label}</Pill>
          <h3 className="mt-1.5 truncate font-display text-base font-bold text-dark">{b.trip_title ?? 'Ulaa trip'}</h3>
          <p className="text-xs text-dark-muted">{dateLine(b)}</p>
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
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-background-warm pt-3">
          {balance > 0 && (
            <div className="col-span-2 flex items-center justify-between gap-3">
              <p className="text-xs text-dark-muted">{b.balance_due_date ? `Pay by ${formatDate(b.balance_due_date, { month: 'short' })}` : 'Balance pending'}</p>
              <PayBalanceButton b={b} />
            </div>
          )}
          <DownloadButtons b={b} className="w-full !px-2" />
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

export default function MobileView(p: ViewProps) {
  const { user, data, failed, tab } = p;
  const name = p.people[0]?.full_name ?? user.email ?? 'Traveller';

  return (
    <section className="bg-background pb-12 pt-24">
      {/* Profile strip */}
      <div className="flex items-center gap-3 px-4 pb-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary font-display text-base font-bold text-white" aria-hidden="true">{initialsOf(name)}</span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-lg font-bold leading-tight text-dark">Hi, {name.split(' ')[0]}</h1>
          <p className="truncate text-xs text-dark-muted">{user.email}</p>
        </div>
        <Button variant="outline" size="sm" onClick={p.signOut}>Sign out</Button>
      </div>

      {/* Sticky filter chips, full width scroller */}
      {!p.nothingAtAll && !failed && (
        <div className="sticky top-20 z-10 bg-background/95 py-2 backdrop-blur">
          <div className="overflow-x-auto px-4 scrollbar-hide" role="group" aria-label="Filter your trips">
            <div className="flex w-max gap-2">
              {TAB_ORDER.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tab === t}
                  onClick={() => p.setTab(t)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-button font-medium transition-all ${tab === t ? 'bg-primary text-white' : 'bg-white text-dark shadow-card'}`}
                >
                  {TAB_LABEL[t]}
                  {t !== 'details' && (
                    <span className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-2xs font-semibold ${tab === t ? 'bg-white/25 text-white' : 'bg-background-warm text-dark-muted'}`}>{p.counts[t]}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3 px-4 pt-2">
        {tab === 'upcoming' && data && <DueAlert dueCount={p.dueSoon.length} overdueCount={p.overdueCount} />}
        {failed && <LoadErrorState what="your trips" onRetry={p.onRetry} />}
        {!data && !failed && <LoadingRows />}
        {p.nothingAtAll && <NothingAtAll />}

        {data && !p.nothingAtAll && tab === 'details' && (
          p.people.length === 0 ? <EmptyTab text="No details on file yet." /> : (
            <>
              <p className="text-xs text-dark-muted">This is what you gave our team when you booked.</p>
              {p.people.map((person) => <PersonCard key={person.key} p={person} />)}
              <ChangeDetailsNote />
            </>
          )
        )}

        {data && !p.nothingAtAll && tab !== 'details' && p.counts[tab] === 0 && <EmptyTab text={EMPTY_COPY[tab]} browse={tab === 'upcoming'} />}
        {tab !== 'waitlist' && tab !== 'details' && p.lists[tab].map((b) => <BookingRow key={b.id} b={b} onOpen={() => p.onOpen({ kind: 'booking', b })} />)}
        {tab === 'waitlist' && p.waitlist.map((w) => <WaitlistRow key={w.id} w={w} onOpen={() => p.onOpen({ kind: 'waitlist', w })} />)}
      </div>
    </section>
  );
}
