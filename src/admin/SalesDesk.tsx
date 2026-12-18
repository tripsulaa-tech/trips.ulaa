import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Disclosure from '../components/ui/Disclosure';
import OwnershipChip from './enquiries/OwnershipChip';
import { supabase } from '../services/supabase';
import {
  ArrowsClockwise, Bell, CurrencyInr, Eye, ListChecks, NotePencil, Phone, PhoneCall, Sun, UserPlus, X,
} from '@phosphor-icons/react';
import ActionsMenu from '../components/ui/ActionsMenu';
import { TableHeaderBar, TablePagination } from '../components/ui/DataTableChrome';
import { WhatsAppIcon } from '../components/icons/WhatsAppIcon';
import type { Enquiry, UpcomingTrip, WaitlistEntry } from '../types/types-index';
import { salesQueues, localDay, localClock, daysAway, waitlistTasks, tabs, type Tab } from './salesQueues';
import { whatsAppUrl } from '../utils/formatPhone';

import { useConfirm } from '../components/ui/useConfirm';
import { useEnquiryStatusActions } from './enquiries/useEnquiryStatusActions';
import ContactOutcomeModal from './enquiries/AdminContactOutcomeModal';
import FollowUpModal, { BookingFollowUpModal } from './enquiries/AdminEnquiryFollowUpModal';
import {
  BOOKING_FOLLOW_UP_TYPE_CONFIG, canSetBookingFollowUp, canSetFollowUp,
} from './enquiries/AdminEnquiryCommon';

function getWhatsAppLink(phone: string, message: string) {
  return whatsAppUrl(phone, encodeURIComponent(message));
}

const PAGE = 10;
const ICONS = { today: Sun, new: UserPlus, follow: PhoneCall, reminders: Bell, waitlist: ListChecks, payment: CurrencyInr };
const icon = 'shrink-0 inline-flex items-center justify-center w-10 h-10 xl:w-9 xl:h-9 rounded-md border-2 border-background-warm text-dark hover:border-primary/40 hover:text-primary transition-colors';
const action = 'inline-flex flex-1 xl:flex-none items-center justify-center gap-1.5 h-10 xl:h-9 px-3 rounded-md border-2 border-primary text-primary text-xs font-button font-semibold whitespace-nowrap hover:bg-primary hover:text-white transition-colors';
const chip = 'inline-flex items-center rounded-md px-1.5 py-0.5 text-2xs font-button font-semibold whitespace-nowrap ';
const row = 'px-4 sm:px-5 py-3 text-sm border-t border-background-warm hover:bg-background/50 transition-colors grid gap-x-4 gap-y-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_14rem] xl:items-center';
const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function SalesDesk({ enquiries, trips, waitlist, loading, reload }: {
  trips: UpcomingTrip[]; waitlist: WaitlistEntry[]; enquiries: Enquiry[]; loading: boolean; reload: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('queue') ?? '';
  const tab: Tab = Object.hasOwn(tabs, asked) ? asked as Tab : 'today';
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [updating, setUpdating] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const navigate = useNavigate();
  const confirm = useConfirm();
  const open = (e: Enquiry) => navigate('/admin/enquiries/' + e.id);
  const actions = useEnquiryStatusActions({
    load: reload, setUpdating, openPayment: open, handleCheckIn: open, handleMarkCompleted: open,
  });
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const today = localDay(now);
  // Who is handling each enquiry, so the desk can show just mine, just unclaimed, or the whole team.
  const [owners, setOwners] = useState<Record<string, { mine: boolean; handled: boolean }> | null>(null);
  const [pickedScope, setScope] = useState<'mine' | 'unclaimed' | 'team' | null>(null);
  useEffect(() => {
    const ids = enquiries.map(e => e.id);
    if (!ids.length) return;
    let live = true;
    void (async () => {
      const next: Record<string, { mine: boolean; handled: boolean }> = {};
      for (let i = 0; i < ids.length; i += 400) {
        const { data } = await supabase.rpc('enquiry_ownership', { p_ids: ids.slice(i, i + 400) });
        for (const o of (data ?? []) as { id: string; handler: string | null; mine: boolean }[]) next[o.id] = { mine: o.mine, handled: !!o.handler };
      }
      if (live) setOwners(next);
    })();
    return () => { live = false; };
  }, [enquiries]);
  const count = (f: (o: { mine: boolean; handled: boolean }) => boolean) => owners ? enquiries.filter(e => f(owners[e.id] ?? { mine: false, handled: false })).length : 0;
  const mineCount = count(o => o.mine);
  const unclaimedCount = count(o => !o.handled);
  const scope = pickedScope ?? (mineCount > 0 ? 'mine' : 'team');
  const scoped = useMemo(() => {
    if (!owners || scope === 'team') return enquiries;
    return enquiries.filter(e => { const o = owners[e.id] ?? { mine: false, handled: false }; return scope === 'mine' ? o.mine : !o.handled; });
  }, [enquiries, owners, scope]);
  const queues = useMemo(() => salesQueues(scoped, today, trips), [scoped, today, trips]);
  const term = query.trim().toLowerCase();
  const offers = waitlistTasks(waitlist, trips, now);
  const matches = offers.filter(({ entry }) => [entry.full_name, entry.phone, entry.trip_title].some(v => v?.toLowerCase().includes(term)));
  const urgent = offers.filter(o => o.urgent).length;
  const rows = (tab === 'waitlist' ? [] : queues[tab]).filter(({ e }) =>
    [e.full_name, e.phone, e.trip_title, e.booking_id].some(v => v?.toLowerCase().includes(term)));
  const total = tab === 'waitlist' ? matches.length : rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE;
  const select = (key: Tab) => { setParams({ queue: key }, { replace: true }); setPage(1); setQuery(''); };
  const clear = async (e: Enquiry, booking: boolean) => {
    if (await confirm({
      title: 'Clear this reminder?', message: 'This removes the saved ' + (booking ? 'booking reminder' : 'callback') + ' for ' + e.full_name + ' for the whole team.',
      confirmLabel: 'Clear reminder', cancelLabel: 'Keep reminder', variant: 'danger',
    })) {
      if (booking) await actions.handleClearBookingFollowUp(e);
      else await actions.handleClearFollowUp(e);
    }
  };
  function due(label: string, day: string, time?: string | null) {
    const late = day < today || (day === today && time && time.slice(0, 5) < localClock(now));
    return <span className={late ? 'text-danger-fg font-semibold' : 'text-dark'}>
      {label} · {late && 'Overdue · '}{day === today ? 'Today' : dateFormat.format(new Date(day + 'T12:00:00'))}
      {time && ' · ' + time.slice(0, 5) + ' IST'}
    </span>;
  }

  return (
    <section className="space-y-3 sm:space-y-4" aria-label="Sales desk">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs sm:text-sm text-dark-muted">
          {scope === 'mine' ? 'My enquiries' : scope === 'unclaimed' ? 'Unclaimed enquiries' : 'Team enquiries'}, {dateFormat.format(new Date(today + 'T12:00:00'))}, {localClock(now)} IST
        </p>
        <div className="flex items-center gap-2">
          <div role="group" aria-label="Whose enquiries" className="inline-flex rounded-md bg-background-warm p-0.5">
            {([['mine', 'Mine', mineCount], ['unclaimed', 'Unclaimed', unclaimedCount], ['team', 'Team', enquiries.length]] as const).map(([key, label, n]) => (
              <button key={key} type="button" aria-pressed={scope === key} onClick={() => { setScope(key); setPage(1); }}
                className={'rounded-md px-2.5 py-1.5 text-xs font-button font-semibold ' + (scope === key ? 'bg-primary text-white shadow-warm' : 'text-dark hover:bg-stone-200')}>
                {label} {owners ? n : ''}
              </button>
            ))}
          </div>
          <button type="button" className={icon + ' bg-white'} onClick={reload} disabled={loading} aria-label="Refresh" title="Refresh">
            <ArrowsClockwise className={loading ? 'animate-spin' : ''} size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 xl:grid-cols-6 gap-2 sm:gap-3" role="group" aria-label="Sales queues">
        {(Object.keys(tabs) as Tab[]).map(key => {
          const Icon = ICONS[key];
          return (
            <button key={key} type="button" aria-pressed={key === tab} onClick={() => select(key)}
              className={`min-w-0 text-left rounded-lg p-2.5 sm:p-3 shadow-card border-2 transition-colors ${key === tab ? 'bg-primary-50 border-primary' : 'bg-white border-transparent hover:border-primary/30'}`}>
              <span className="flex items-center gap-2">
                <Icon size={18} className="shrink-0 text-primary" aria-hidden="true" />
                <span className="text-xl sm:text-2xl font-bold leading-tight text-dark tabular-nums">
                  {loading ? '…' : key === 'waitlist' ? offers.length : queues[key].length}
                </span>
              </span>
              <span className="block mt-0.5 text-xs font-medium text-dark-muted truncate">{tabs[key][0]}</span>
            </button>
          );
        })}
      </div>

      {tab === 'today' && !!urgent && !loading && (
        <button type="button" onClick={() => select('waitlist')}
          className="w-full text-left rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-sm font-semibold text-warning-fg">
          {urgent} waitlist {urgent === 1 ? 'entry needs' : 'entries need'} attention. View waitlist
        </button>
      )}

      <div className="bg-white rounded-lg shadow-card overflow-hidden">
        <TableHeaderBar title={tabs[tab][0]} rangeStart={start + 1} rangeEnd={Math.min(start + PAGE, total)}
          total={loading ? 0 : total} itemLabel="records" searchValue={query}
          onSearchChange={value => { setQuery(value); setPage(1); }} searchPlaceholder="Name, phone, trip or booking ID" />
        <p className="px-4 sm:px-5 -mt-2 pb-3 text-xs text-dark-muted">{tabs[tab][1]}</p>

        <div aria-live="polite">
          {(loading || !total) && (
            <p className="border-t border-background-warm px-4 py-10 text-center text-sm text-dark-muted">
              {loading ? 'Loading enquiries…' : term ? 'No matches. Try a name, phone number or trip.' : 'All clear. Nothing in this queue right now.'}
            </p>
          )}
        </div>

        <ul>
          {!loading && tab === 'waitlist' && matches.slice(start, start + PAGE).map(({ entry, text, urgent }) => (
            <li key={entry.id} className={row}>
              <div className="min-w-0">
                <p className="font-semibold text-dark truncate">{entry.full_name}</p>
                <p className="text-xs text-dark-muted break-words">{entry.trip_title}{entry.phone && ', ' + entry.phone}</p>
              </div>
              <p className={urgent ? 'text-xs font-semibold text-danger-fg' : 'text-xs text-dark-muted'}>{text}</p>
              <div className="flex items-center gap-1.5 xl:justify-end">
                <Link className={action} to={'/admin/waitlist?trip=' + entry.trip_id + '&entry=' + entry.id}>Review offer</Link>
                {entry.phone && <>
                  <a className={icon} href={'tel:' + entry.phone} aria-label={'Call ' + entry.full_name} title="Call"><Phone size={16} /></a>
                  <a className={icon} href={getWhatsAppLink(entry.phone, 'Hi ' + entry.full_name + ', are you still interested in ' + (entry.trip_title || 'your waitlisted trip') + ' with Ulaa?')} target="_blank" rel="noopener noreferrer" aria-label={'WhatsApp ' + entry.full_name} title="WhatsApp"><WhatsAppIcon size={16} /></a>
                </>}
              </div>
            </li>
          ))}
          {!loading && rows.slice(start, start + PAGE).map(({ e, payment, unscheduled, key }) => {
            const gap = daysAway(key.slice(0, 10), today);
            const period = gap < 0 ? 'Overdue' : gap === 0 ? 'Today' : gap <= 7 ? 'Next 7 days' : 'Later';
            const untilDue = e.balance_due_date ? daysAway(e.balance_due_date, today) : 0;
            const waiting = now.getTime() - Date.parse(e.created_at) >= 86400000;
            const log = !(e.has_payment ?? e.amount_paid > 0) && ['new_enquiry', 'contacted', 'advance_pending'].includes(e.journey_stage);
            const callback = canSetFollowUp(e);
            const booking = canSetBookingFollowUp(e);
            const subject = e.trip_title || 'your trip';
            const reason = tab === 'payment' ? 'Could you confirm the payment status for ' + subject + '? If you’ve already paid, please let us know so we can check.' :
              e.status === 'new' ? 'Thanks for asking about ' + subject + '. Would you like the itinerary or a quick call?' :
              e.booking_follow_up_at && !e.follow_up_at ? 'I’m checking in about your booking for ' + subject + '. Is there anything you need help with?' :
              'Is now a good time to discuss ' + subject + '?';
            const message = 'Hi ' + e.full_name.trim().split(/\s+/)[0] + ', this is Ulaa. ' + reason;
            const callbackLabel = (e.follow_up_at ? 'Edit' : 'Set') + ' callback';
            const reminderLabel = (e.booking_follow_up_at ? 'Edit' : 'Set') + ' reminder';
            const main = log ? { label: 'Log contact', run: () => actions.setContactOutcomeTarget(e) }
              : callback ? { label: callbackLabel, run: () => actions.openFollowUpModal(e) }
              : booking ? { label: reminderLabel, run: () => actions.setBookingFollowUpTarget(e) }
              : { label: 'View details', run: () => open(e) };
            return (
              <li key={e.id} className={row}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link className="font-semibold text-dark hover:text-primary truncate" to={'/admin/enquiries/' + e.id}>{e.full_name}</Link>
                    <OwnershipChip id={e.id} />
                    {(tab === 'follow' || tab === 'reminders') && !unscheduled && <span className={chip + (gap < 0 ? 'bg-danger-bg text-danger-fg' : 'bg-info-bg text-info-fg')}>{period}</span>}
                    {e.status === 'new' && <span className={chip + (waiting ? 'bg-danger-bg text-danger-fg' : 'bg-success-bg text-success-fg')}>{waiting ? 'Waiting 24h+' : 'New'}</span>}
                    {payment && <span className={chip + 'bg-warning-bg text-warning-fg'}>{payment === 'Part paid' && (e.advance_short ?? e.amount_paid < e.booking_amount) ? 'Advance part paid' : payment === 'Unpaid' ? 'Advance pending' : payment}</span>}
                  </div>
                  <p className="text-xs text-dark break-words">{e.trip_title || 'General enquiry'}{e.departure_date && ', departs ' + dateFormat.format(new Date(e.departure_date + 'T12:00:00'))}</p>
                  <p className="text-xs text-dark-muted break-words">{e.phone || 'No phone'}{e.booking_id && ', ' + e.booking_id}</p>
                </div>
                <div className="min-w-0 text-xs leading-5 break-words">
                  {e.status === 'new' && <p className="text-dark-muted">Received {dateFormat.format(new Date(e.created_at))}</p>}
                  {unscheduled && <p className="font-semibold text-warning-fg">No callback scheduled</p>}
                  {payment && <p>{e.balance_due_date ? due('Balance due', e.balance_due_date) : 'No payment deadline set'}{untilDue > 0 && untilDue <= 14 && ' (within 14 days)'}</p>}
                  {e.follow_up_at && <p>{due('Callback', e.follow_up_at, e.follow_up_time)}</p>}
                  {e.booking_follow_up_at && <p>{due(e.booking_follow_up_type ? BOOKING_FOLLOW_UP_TYPE_CONFIG[e.booking_follow_up_type].label : 'Booking reminder', e.booking_follow_up_at, e.booking_follow_up_time)}</p>}
                  {e.booking_follow_up_at && e.booking_follow_up_notes && <p className="text-dark-muted">{e.booking_follow_up_notes}</p>}
                  {e.last_contact_outcome && <p className="text-dark-muted line-clamp-2" title={e.last_contact_notes ?? undefined}>Last contact: {e.last_contact_outcome.replace(/_/g, ' ')}{e.last_contact_notes && ', ' + e.last_contact_notes}</p>}
                </div>
                <div className="flex items-center gap-1.5 xl:justify-end">
                  <button type="button" className={action} onClick={main.run}>{main.label}</button>
                  {e.phone && <>
                    <a className={icon} href={'tel:' + e.phone} aria-label={'Call ' + e.full_name} title="Call"><Phone size={16} /></a>
                    <a className={icon} href={getWhatsAppLink(e.phone, message)} target="_blank" rel="noopener noreferrer" aria-label={'WhatsApp ' + e.full_name} title="WhatsApp"><WhatsAppIcon size={16} /></a>
                  </>}
                  <ActionsMenu variant="plain" label={'More actions for ' + e.full_name} disabled={!!updating} items={[
                    { label: 'View details', icon: Eye, onClick: () => open(e) },
                    { label: callbackLabel, icon: PhoneCall, hidden: !callback || !log, onClick: () => actions.openFollowUpModal(e) },
                    { label: reminderLabel, icon: NotePencil, hidden: !booking || (!log && !callback), onClick: () => actions.setBookingFollowUpTarget(e) },
                    { label: 'Clear callback', icon: X, danger: true, hidden: !e.follow_up_at, onClick: () => void clear(e, false) },
                    { label: 'Clear reminder', icon: X, danger: true, hidden: !e.booking_follow_up_at, onClick: () => void clear(e, true) },
                  ]} />
                </div>
              </li>
            );
          })}
        </ul>
        {!loading && <TablePagination currentPage={current} totalPages={pages} onPageChange={setPage} />}
      </div>

      <Disclosure title={<>How to use the desk and get alerts</>}>
        <p className="mt-2">Start with overdue calls. Log the outcome or set the next callback. Use booking reminders for documents and balances. Clear a reminder once handled. Each traveller in a group has a separate record.</p>
        <p className="mt-1">The team shares reminders. Times are in India Standard Time. Check the inbox bell for due alerts. Use the other bell to allow device notifications. No customer message is sent automatically.</p>
      </Disclosure>
      <ContactOutcomeModal target={actions.contactOutcomeTarget} onClose={() => actions.setContactOutcomeTarget(null)}
        onSave={actions.handleSaveContactOutcome} saving={actions.savingContactOutcome} />
      <FollowUpModal target={actions.followUpTarget} onClose={() => actions.setFollowUpTarget(null)}
        followUpDate={actions.followUpDate} setFollowUpDate={actions.setFollowUpDate}
        followUpTime={actions.followUpTime} setFollowUpTime={actions.setFollowUpTime}
        onSave={actions.handleSaveFollowUp} saving={!!updating} />
      <BookingFollowUpModal target={actions.bookingFollowUpTarget} onClose={() => actions.setBookingFollowUpTarget(null)}
        onSave={actions.handleSaveBookingFollowUp} saving={!!updating} />
    </section>
  );
}
