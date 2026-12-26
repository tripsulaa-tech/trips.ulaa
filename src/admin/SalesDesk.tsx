import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { SalesDeskGuide } from './DeskGuides';
import { DeskStrip } from './DeskChrome';
import { Chip } from './enquiries/AdminEnquiryFilterPanel';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import { useAdminPageSize } from '../hooks/useAdminPageSize';
import { KpiCards, KpiCarousel } from '../components/ui/KpiCards';
import { segBtn, segGroup } from './salesCredit';
import OwnershipChip from './enquiries/OwnershipChip';
import { supabase } from '../services/supabase';
import {
  Bell, CurrencyInr, Eye, ListChecks, NotePencil, Phone, PhoneCall, Sun, UserPlus, X, WhatsappLogo } from '@phosphor-icons/react';
import ActionsMenu from '../components/ui/ActionsMenu';
import { TableHeaderBar, TablePagination } from '../components/ui/DataTableChrome';
import { WhatsAppIcon } from '../components/icons/WhatsAppIcon';
import type { Enquiry, UpcomingTrip, WaitlistEntry } from '../types/types-index';
import { salesQueues, localDay, localClock, daysAway, waitlistTasks, tabs, type Tab } from './salesQueues';
import { whatsAppUrl } from '../utils/formatPhone';
import { whatsAppTemplates, fillTemplate } from '../utils/whatsappTemplates';
import TeamTemplatesPanel from './MyTemplatesModal';
import { useSavedTemplates } from '../hooks/useSavedTemplates';

import { useConfirm } from '../components/ui/useConfirm';
import { usePermissions } from '../context/useAuth';
import { useEnquiryStatusActions } from './enquiries/useEnquiryStatusActions';
import ContactOutcomeModal from './enquiries/AdminContactOutcomeModal';
import FollowUpModal, { BookingFollowUpModal } from './enquiries/AdminEnquiryFollowUpModal';
import {
  BOOKING_FOLLOW_UP_TYPE_CONFIG, canSetBookingFollowUp, canSetFollowUp, listStatusBadge,
} from './enquiries/AdminEnquiryCommon';

function getWhatsAppLink(phone: string, message: string) {
  return whatsAppUrl(phone, encodeURIComponent(message));
}

const ICONS = { today: Sun, new: UserPlus, follow: PhoneCall, reminders: Bell, waitlist: ListChecks, payment: CurrencyInr };
// Main row action: the app Button, trimmed to the height of the icons beside it.
const actionBtn = 'flex-1 xl:flex-none !min-h-[44px] sm:!min-h-[36px] !py-1.5 !px-3 !text-xs whitespace-nowrap';
// Call and WhatsApp beside the main button: the icon only, no border.
const contactIcon = 'inline-flex items-center justify-center h-11 w-11 sm:h-9 sm:w-9 shrink-0 rounded-md text-primary hover:bg-background-warm active:bg-background-warm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary';
// Sales cards: small round Call and WhatsApp buttons, with a 44px tap area.
const roundIcon = "relative after:absolute after:-inset-1.5 after:content-[''] inline-flex items-center justify-center w-8 h-8 shrink-0 rounded-full bg-primary/10 text-primary active:bg-primary active:text-white outline-none focus-visible:ring-2 focus-visible:ring-primary";
// Same pill as the month filter on the public trips page (TripSearchFilterBar).
const monthPill = (on: boolean) => 'shrink-0 flex items-center gap-1 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-md text-xs font-button font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 '
  + (on ? 'bg-primary text-white' : 'bg-background-warm text-dark');
const openLink = (url: string) => window.open(url, '_blank', 'noopener,noreferrer');
const chip = 'inline-flex items-center rounded-md px-1.5 py-0.5 text-2xs font-button font-semibold whitespace-nowrap ';
const row = 'px-4 sm:px-5 py-3 text-sm border-t border-background-warm hover:bg-background/50 transition-colors grid gap-x-4 gap-y-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_16rem] xl:items-center';
const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

export default function SalesDesk({ enquiries, trips, waitlist, loading, reload }: {
  trips: UpcomingTrip[]; waitlist: WaitlistEntry[]; enquiries: Enquiry[]; loading: boolean; reload: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('queue') ?? '';
  const tab: Tab = Object.hasOwn(tabs, asked) ? asked as Tab : 'today';
  const { isSales } = usePermissions();
  const [query, setQuery] = useState('');
  const [tripId, setTripId] = useState('');
  const [quick, setQuick] = useState('');
  const [pageSize] = useAdminPageSize('sales-desk');
  const [page, setPage] = useState(1);
  const [updating, setUpdating] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const navigate = useNavigate();
  const confirm = useConfirm();
  const saved = useSavedTemplates();
  const [view, setView] = useState<'leads' | 'templates'>('leads');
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
  // Trip dropdown: every upcoming trip (soonest first) plus any other trip that has records here,
  // each with how many records it has in the open queue.
  const inQueue = (id: string) => tab === 'waitlist'
    ? offers.filter(o => o.entry.trip_id === id).length
    : tabRows.filter(({ e }) => e.trip_id === id).length;
  const queueTrips = new Map<string, string>(tab === 'waitlist'
    ? offers.filter(o => o.entry.trip_id).map(o => [o.entry.trip_id, o.entry.trip_title || 'Trip'] as const)
    : tabRows.filter(({ e }) => e.trip_id).map(({ e }) => [e.trip_id as string, e.trip_title || 'Trip'] as const));
  const upcoming = [...trips].sort((x, y) => (x.start_date ?? '').localeCompare(y.start_date ?? ''));
  const tripOptions: [string, string][] = [
    ...upcoming.map(t => [t.id, t.title] as [string, string]),
    ...[...queueTrips].filter(([id]) => !upcoming.some(t => t.id === id)).sort((x, y) => x[1].localeCompare(y[1])),
  ];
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

  const viewTabs = (
    <div role="group" aria-label="Sales desk view" className={segGroup + ' w-fit'}>
      {([['leads', 'Leads'], ['templates', 'Templates']] as const).map(([key, label]) => (
        <button key={key} type="button" aria-pressed={view === key} className={segBtn(view === key)}
          onClick={() => { setView(key); if (key === 'templates') void saved.reload(); }}>
          {label}
        </button>
      ))}
    </div>
  );
  if (view === 'templates') {
    return (
      <section className="space-y-3 sm:space-y-4" aria-label="Sales desk">
        {viewTabs}
        <TeamTemplatesPanel trips={trips} templates={saved.templates} reload={saved.reload} />
      </section>
    );
  }

  return (
    <section className="space-y-3 sm:space-y-4" aria-label="Sales desk">
      {viewTabs}
      <KpiCards cards={queueCards} columns={6} />
      <KpiCarousel cards={queueCards} />

      <DeskStrip
        caption={
          <div role="group" aria-label="Whose enquiries" className={isSales ? 'flex gap-2' : segGroup}>
            {([['mine', 'Mine', mineCount], ['unclaimed', 'Unclaimed', unclaimedCount], ['team', 'Team', enquiries.length]] as const).map(([key, label, n]) => (
              <button key={key} type="button" aria-pressed={scope === key} onClick={() => { setScope(key); setPage(1); }}
                className={isSales ? monthPill(scope === key) : segBtn(scope === key)}>
                {label} {isSales
                  ? owners && <span className={'inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-meta font-semibold ' + (scope === key ? 'bg-white/25 text-white' : 'bg-white text-primary')}>{n}</span>
                  : owners ? n : ''}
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
          className="w-full text-left rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-sm font-semibold text-warning-fg min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
          {urgent} waitlist {urgent === 1 ? 'entry needs' : 'entries need'} attention. View waitlist
        </button>
      )}

      <div className="bg-white rounded-lg shadow-card overflow-hidden">
        <TableHeaderBar title={tabs[tab][0]} rangeStart={start + 1} rangeEnd={Math.min(start + pageSize, total)}
          total={loading ? 0 : total} itemLabel="records" searchValue={query}
          onSearchChange={value => { setQuery(value); setPage(1); }} searchPlaceholder="Name, phone, trip or booking ID" pageSizeKey="sales-desk" />
        <p className="hidden sm:block px-4 sm:px-5 -mt-2 pb-3 text-xs text-dark-muted">{tabs[tab][1]}</p>
        {!loading && (quickViews.length > 0 || tripOptions.length > 0) && (
          <div className="flex flex-nowrap items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible px-4 sm:px-5 pb-3 app-scroll max-sm:[&>button]:h-11" role="group" aria-label="Quick views">
            {quickViews.map(([key, text]) => ({ key, text, n: byTrip.filter(tests[key]).length }))
              // A view with nothing in it is only worth a chip while it is the one selected.
              .filter(({ key, n }) => n > 0 || quick === key)
              .map(({ key, text, n }) => (
                <Chip key={key} selected={quick === key} count={n} onClick={() => { setQuick(quick === key ? '' : key); setPage(1); }}>{text}</Chip>
              ))}
            {tripOptions.length > 0 && (
              <div className="min-w-40 flex-1 sm:w-60 sm:flex-none" aria-label="Upcoming trip">
                <Select<string> size="sm" value={tripId} title="Upcoming trip" placeholder="All trips"
                  onChange={id => { setTripId(id); setPage(1); }}
                  options={[{ value: '', label: 'All trips' }, ...tripOptions.map(([id, title]) => ({ value: id, label: title + ' (' + inQueue(id) + ')' }))]} />
              </div>
            )}
          </div>
        )}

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
                <Button variant="outline" size="sm" className={actionBtn} onClick={() => navigate('/admin/waitlist?trip=' + entry.trip_id + '&entry=' + entry.id)}>Review offer</Button>
                {entry.phone && <>
                  <button type="button" className={`${contactIcon} focus-visible:ring-2 focus-visible:ring-primary`} aria-label={'Call ' + entry.full_name} title="Call" onClick={() => { window.location.href = 'tel:' + entry.phone; }}><Phone size={20} aria-hidden="true" /></button>
                  <button type="button" className={`${contactIcon} focus-visible:ring-2 focus-visible:ring-primary`} aria-label={'WhatsApp ' + entry.full_name} title="WhatsApp" onClick={() => openLink(getWhatsAppLink(entry.phone, 'Hi ' + entry.full_name + ', are you still interested in ' + (entry.trip_title || 'your waitlisted trip') + ' with Ulaa?'))}><WhatsAppIcon size={20} aria-hidden="true" /></button>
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
            const trip = trips.find(t => t.id === e.trip_id);
            const templates = trip && e.phone ? whatsAppTemplates(trip, e.full_name) : [];
            const callbackLabel = (e.follow_up_at ? 'Edit' : 'Set') + ' callback';
            const reminderLabel = (e.booking_follow_up_at ? 'Edit' : 'Set') + ' reminder';
            const main = log ? { label: 'Log contact', run: () => actions.setContactOutcomeTarget(e) }
              : callback ? { label: callbackLabel, run: () => actions.openFollowUpModal(e) }
              : booking ? { label: reminderLabel, run: () => actions.setBookingFollowUpTarget(e) }
              : { label: 'View details', run: () => open(e) };
            const moreMenu = (
              <ActionsMenu size="lg" label={'More actions for ' + e.full_name} disabled={!!updating} items={[
        { label: 'View details', icon: Eye, onClick: () => open(e) },
        ...(e.phone ? saved.templates.map(t => ({ label: 'WhatsApp: ' + t.title, icon: WhatsappLogo, onClick: () => openLink(getWhatsAppLink(e.phone, fillTemplate(t.body, trip, e.full_name, e.trip_title || 'your trip'))) })) : []),
        ...templates.map(t => ({ label: 'WhatsApp: ' + t.label, icon: WhatsappLogo, onClick: () => openLink(getWhatsAppLink(e.phone, t.text)) })),
        { label: callbackLabel, icon: PhoneCall, hidden: !callback || !log, onClick: () => actions.openFollowUpModal(e) },
        { label: reminderLabel, icon: NotePencil, hidden: !booking || (!log && !callback), onClick: () => actions.setBookingFollowUpTarget(e) },
        { label: 'Clear callback', icon: X, danger: true, hidden: !e.follow_up_at, onClick: () => void clear(e, false) },
        { label: 'Clear reminder', icon: X, danger: true, hidden: !e.booking_follow_up_at, onClick: () => void clear(e, true) },
      ]} />
            );
            if (isSales) {
              // Who, what next, by when. Everything else is one tap away in View details.
              const next = tab === 'payment' ? e.balance_due_date
                : [e.follow_up_at, e.booking_follow_up_at].filter(Boolean).sort()[0];
              const days = next ? daysAway(next.slice(0, 10), today) : null;
              const time = next && next === e.follow_up_at ? e.follow_up_time : next && next === e.booking_follow_up_at ? e.booking_follow_up_time : null;
              const late = days !== null && (days < 0 || (days === 0 && !!time && time.slice(0, 5) < localClock(now)));
              const when = days === null ? (e.status === 'new' ? (waiting ? 'Waiting 24h+' : 'New') : unscheduled ? 'No callback' : '')
                : days < 0 ? `${-days} ${days === -1 ? 'day' : 'days'} late`
                : days === 0 ? 'Today' + (time ? ' ' + time.slice(0, 5) : '')
                : shortDate.format(new Date(next!.slice(0, 10) + 'T12:00:00'));
              const whenColor = late || (days === null && e.status === 'new' && waiting) ? 'bg-danger-bg text-danger-fg'
                : days === 0 || unscheduled ? 'bg-warning-bg text-warning-fg' : 'bg-info-bg text-info-fg';
              const stage = payment === 'Part paid' && (e.advance_short ?? e.amount_paid < e.booking_amount) ? 'Advance part paid'
                : payment === 'Unpaid' ? 'Advance pending' : payment || listStatusBadge(e).label;
              const note = e.booking_follow_up_at && next === e.booking_follow_up_at && e.booking_follow_up_type
                ? BOOKING_FOLLOW_UP_TYPE_CONFIG[e.booking_follow_up_type].label
                : e.last_contact_notes || e.last_contact_outcome?.replace(/_/g, ' ');
              return (
                <li key={e.id} className="px-4 sm:px-5 py-3 border-t border-background-warm">
                  <div className="flex items-start justify-between gap-2">
                    <Link className="min-w-0 text-base font-semibold text-dark hover:text-primary [overflow-wrap:anywhere]" to={'/admin/enquiries/' + e.id}>{e.full_name}</Link>
                    {when && <span className={'shrink-0 rounded-md px-2 py-0.5 text-xs font-button font-semibold whitespace-nowrap ' + whenColor}>{when}</span>}
                  </div>
                  <p className="truncate text-xs text-dark-muted">
                    {e.trip_title || 'No trip yet'}{e.departure_date && ', ' + shortDate.format(new Date(e.departure_date + 'T12:00:00'))}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className={chip + 'bg-warning-bg text-warning-fg'}>{stage}</span>
                    <OwnershipChip id={e.id} show="action" />
                  </div>
                  {note && <p className="mt-1 truncate text-xs text-dark-muted">{note}</p>}
                  <div className="mt-2 flex items-center gap-3">
                    <Button variant={log ? 'primary' : 'outline'} size="sm" className={actionBtn} onClick={main.run}>{main.label}</Button>
                    {e.phone && <>
                      <button type="button" className={`${roundIcon} focus-visible:ring-2 focus-visible:ring-primary`} aria-label={'Call ' + e.full_name} title="Call" onClick={() => { window.location.href = 'tel:' + e.phone; }}><Phone size={16} aria-hidden="true" /></button>
                      <button type="button" className={`${roundIcon} focus-visible:ring-2 focus-visible:ring-primary`} aria-label={'WhatsApp ' + e.full_name} title="WhatsApp" onClick={() => openLink(getWhatsAppLink(e.phone, message))}><WhatsAppIcon size={16} aria-hidden="true" /></button>
                    </>}
                    {moreMenu}
                  </div>
                </li>
              );
            }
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
                  <p className="flex min-w-0 items-baseline gap-1 text-xs text-dark" title={e.trip_title || undefined}>
                    <span className="truncate">{e.trip_title || 'General enquiry'}</span>
                    {e.departure_date && <span className="shrink-0 text-dark-muted">· {shortDate.format(new Date(e.departure_date + 'T12:00:00'))}</span>}
                  </p>
                  <p className="text-xs">
                    <span className="font-semibold text-dark">{e.phone || 'No phone'}</span>
                    {e.booking_id && <span className="block sm:inline sm:ml-2 text-2xs text-dark-muted">{e.booking_id}</span>}
                  </p>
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
                  <Button variant={log ? 'primary' : 'outline'} size="sm" className={actionBtn} onClick={main.run}>{main.label}</Button>
                  {e.phone && <>
                    <button type="button" className={`${contactIcon} focus-visible:ring-2 focus-visible:ring-primary`} aria-label={'Call ' + e.full_name} title="Call" onClick={() => { window.location.href = 'tel:' + e.phone; }}><Phone size={20} aria-hidden="true" /></button>
                    <button type="button" className={`${contactIcon} focus-visible:ring-2 focus-visible:ring-primary`} aria-label={'WhatsApp ' + e.full_name} title="WhatsApp" onClick={() => openLink(getWhatsAppLink(e.phone, message))}><WhatsAppIcon size={20} aria-hidden="true" /></button>
                  </>}
                  {moreMenu}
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
