import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SalesDeskGuide } from './DeskGuides';
import { AppliedTags, DeskStrip, FiltersButton } from './DeskChrome';
import { Chip } from './enquiries/AdminEnquiryFilterPanel';
import AppSelect from '../components/ui/AppSelect';
import { useAdminPageSize } from '../hooks/useAdminPageSize';
import { KpiCards, KpiCarousel } from '../components/ui/KpiCards';
import { deskIconBtn, field, segBtn, segGroup } from './salesCredit';
import OwnershipChip from './enquiries/OwnershipChip';
import { supabase } from '../services/supabase';
import {
  Bell, CurrencyInr, Eye, ListChecks, NotePencil, Phone, PhoneCall, Sun, UserPlus, X,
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

const ICONS = { today: Sun, new: UserPlus, follow: PhoneCall, reminders: Bell, waitlist: ListChecks, payment: CurrencyInr };
const icon = deskIconBtn.replace(' bg-white', '');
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
  const [tripId, setTripId] = useState('');
  const [quick, setQuick] = useState('');
  const [pageSize] = useAdminPageSize('sales-desk');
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
  const tabRows = tab === 'waitlist' ? [] : queues[tab];
  const matches = offers.filter(({ entry }) => (!tripId || entry.trip_id === tripId) && [entry.full_name, entry.phone, entry.trip_title].some(v => v?.toLowerCase().includes(term)));
  const urgent = offers.filter(o => o.urgent).length;
  // Trip filter options come from the open queue, so every option has at least one record.
  const tripOptions = [...new Map<string, string>(tab === 'waitlist'
    ? offers.filter(o => o.entry.trip_id).map(o => [o.entry.trip_id, o.entry.trip_title || 'Trip'] as const)
    : tabRows.filter(({ e }) => e.trip_id).map(({ e }) => [e.trip_id as string, e.trip_title || 'Trip'] as const)).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]));
  const byTrip = tabRows.filter(({ e }) => (!tripId || e.trip_id === tripId) &&
    [e.full_name, e.phone, e.trip_title, e.booking_id].some(v => v?.toLowerCase().includes(term)));
  // Quick views: slice the open queue by when it is due, or by what is missing.
  type QueueRow = (typeof tabRows)[number];
  const dueIn = ({ key }: QueueRow) => key.startsWith('~') ? NaN : daysAway(key.slice(0, 10), today);
  const tests: Record<string, (r: QueueRow) => boolean> = {
    overdue: r => dueIn(r) < 0,
    today: r => dueIn(r) === 0,
    week: r => dueIn(r) > 0 && dueIn(r) <= 7,
    waiting: r => r.e.status === 'new' && now.getTime() - Date.parse(r.e.created_at) >= 86400000,
    nodate: r => tab === 'payment' ? r.key === '~' : r.unscheduled,
  };
  const quickViews: [string, string][] = ({
    today: [['overdue', 'Overdue'], ['today', 'Due today'], ['waiting', 'Waiting 24h+'], ['nodate', 'No callback scheduled']],
    new: [['waiting', 'Waiting 24h+']],
    follow: [['overdue', 'Overdue'], ['today', 'Due today'], ['week', 'Next 7 days'], ['nodate', 'No callback scheduled']],
    reminders: [['overdue', 'Overdue'], ['today', 'Due today'], ['week', 'Next 7 days']],
    payment: [['overdue', 'Overdue'], ['week', 'Next 7 days'], ['nodate', 'No deadline set']],
    waitlist: [],
  } as Record<Tab, [string, string][]>)[tab];
  const rows = byTrip.filter(r => !quick || tests[quick]?.(r));
  const total = tab === 'waitlist' ? matches.length : rows.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  const tripTags = tripId ? [{ key: 'trip', text: 'Trip: ' + (tripOptions.find(([id]) => id === tripId)?.[1] ?? 'Trip'), clear: () => { setTripId(''); setPage(1); } }] : [];
  const filtersButton = tripOptions.length > 1 || tripId ? (
    <FiltersButton count={tripTags.length}>
      <label className="block space-y-1">
        <span className="text-xs text-dark-muted">Trip</span>
        <AppSelect className={field + ' w-full'} aria-label="Trip" value={tripId} onChange={e => { setTripId(e.target.value); setPage(1); }}>
          <option value="">All trips</option>
          {tripOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </AppSelect>
      </label>
    </FiltersButton>
  ) : undefined;
  const select = (key: Tab) => { setParams({ queue: key }, { replace: true }); setPage(1); setQuery(''); setTripId(''); setQuick(''); };
  const clear = async (e: Enquiry, booking: boolean) => {
    if (await confirm({
      title: 'Clear this reminder?', message: 'This removes the saved ' + (booking ? 'booking reminder' : 'callback') + ' for ' + e.full_name + ' for the whole team.',
      confirmLabel: 'Clear reminder', cancelLabel: 'Keep reminder', variant: 'danger',
    })) {
      if (booking) await actions.handleClearBookingFollowUp(e);
      else await actions.handleClearFollowUp(e);
    }
  };
  // `badged`: the row already shows an Overdue/Today chip, so the line only needs the date (still red when late).
  function due(label: string, day: string, time?: string | null, badged = false) {
    const late = day < today || (day === today && time && time.slice(0, 5) < localClock(now));
    return <span className={late ? 'text-danger-fg font-semibold' : 'text-dark'}>
      {label} · {late && !badged && 'Overdue · '}{day === today ? 'Today' : dateFormat.format(new Date(day + 'T12:00:00'))}
      {time && ' · ' + time.slice(0, 5) + ' IST'}
    </span>;
  }

  const queueCards = (Object.keys(tabs) as Tab[]).map(key => ({
    label: tabs[key][0],
    hint: ({today: 'Due now',new: 'Unanswered',follow: 'Need a next step',reminders: 'Scheduled',waitlist: 'Open offers',payment: 'Pending payments'} as Record<Tab, string>)[key],
    value: loading ? '…' : key === 'waitlist' ? offers.length : queues[key].length,
    icon: ICONS[key],
    selected: key === tab,
    onClick: () => select(key),
  }));

  return (
    <section className="space-y-3 sm:space-y-4" aria-label="Sales desk">
      <KpiCards cards={queueCards} columns={6} />
      <KpiCarousel cards={queueCards} />

      <DeskStrip
        caption={
          <div role="group" aria-label="Whose enquiries" className={segGroup}>
            {([['mine', 'Mine', mineCount], ['unclaimed', 'Unclaimed', unclaimedCount], ['team', 'Team', enquiries.length]] as const).map(([key, label, n]) => (
              <button key={key} type="button" aria-pressed={scope === key} onClick={() => { setScope(key); setPage(1); }}
                className={segBtn(scope === key)}>
                {label} {owners ? n : ''}
              </button>
            ))}
          </div>
        }
        guide={<SalesDeskGuide />}
        onRefresh={reload}
        refreshing={loading}
      />

      {tab === 'today' && !!urgent && !loading && (
        <button type="button" onClick={() => select('waitlist')}
          className="w-full text-left rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-sm font-semibold text-warning-fg">
          {urgent} waitlist {urgent === 1 ? 'entry needs' : 'entries need'} attention. View waitlist
        </button>
      )}

      <div className="bg-white rounded-lg shadow-card overflow-hidden">
        <TableHeaderBar title={tabs[tab][0]} rangeStart={start + 1} rangeEnd={Math.min(start + pageSize, total)}
          total={loading ? 0 : total} itemLabel="records" searchValue={query}
          onSearchChange={value => { setQuery(value); setPage(1); }} searchPlaceholder="Name, phone, trip or booking ID" actions={filtersButton} pageSizeKey="sales-desk" />
        <p className="px-4 sm:px-5 -mt-2 pb-3 text-xs text-dark-muted">{tabs[tab][1]}</p>
        {!loading && quickViews.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 pb-3" role="group" aria-label="Quick views">
            {quickViews.map(([key, text]) => {
              const n = byTrip.filter(tests[key]).length;
              return <Chip key={key} selected={quick === key} count={n} dim={n === 0} onClick={() => { setQuick(quick === key ? '' : key); setPage(1); }}>{text}</Chip>;
            })}
          </div>
        )}
        <AppliedTags tags={tripTags} onClearAll={() => { setTripId(''); setQuick(''); setPage(1); }} />

        <div aria-live="polite">
          {(loading || !total) && (
            <p className="border-t border-background-warm px-4 py-10 text-center text-sm text-dark-muted">
              {loading ? 'Loading enquiries…' : term ? 'No matches. Try a name, phone number or trip.' : 'All clear. Nothing in this queue right now.'}
            </p>
          )}
        </div>

        <ul>
          {!loading && tab === 'waitlist' && matches.slice(start, start + pageSize).map(({ entry, text, urgent }) => (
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
          {!loading && rows.slice(start, start + pageSize).map(({ e, payment, unscheduled, key }) => {
            const gap = daysAway(key.slice(0, 10), today);
            const period = gap < 0 ? 'Overdue' : gap === 0 ? 'Today' : gap <= 7 ? 'Next 7 days' : 'Later';
            const untilDue = e.balance_due_date ? daysAway(e.balance_due_date, today) : 0;
            const waiting = now.getTime() - Date.parse(e.created_at) >= 86400000;
            const log = !(e.has_payment ?? e.amount_paid > 0) && ['new_enquiry', 'contacted', 'advance_pending'].includes(e.journey_stage);
            const callback = canSetFollowUp(e);
            const booking = canSetBookingFollowUp(e);
            const badged = (tab === 'follow' || tab === 'reminders') && !unscheduled;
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
                    {badged && <span className={chip + (gap < 0 ? 'bg-danger-bg text-danger-fg' : 'bg-info-bg text-info-fg')}>{period}</span>}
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
                  {e.follow_up_at && <p>{due('Callback', e.follow_up_at, e.follow_up_time, badged)}</p>}
                  {e.booking_follow_up_at && <p>{due(e.booking_follow_up_type ? BOOKING_FOLLOW_UP_TYPE_CONFIG[e.booking_follow_up_type].label : 'Booking reminder', e.booking_follow_up_at, e.booking_follow_up_time, badged)}</p>}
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
