import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, CaretDown, CaretUp, FileArrowDown, Gift, PencilSimple, ShareNetwork, Trash, UserPlus } from '@phosphor-icons/react';
import Button from '../../components/ui/Button';
import AppSelect from '../../components/ui/AppSelect';
import { useToast } from '../../components/ui/useToast';
import { WHATSAPP_NUMBER } from '../../constants/site';
import { formatDate, getWhatsAppLink } from '../../utils/utils-index';
import { setRebookPrefill, type RebookPerson } from '../../utils/rebookPrefill';
import { requestBookingChanges, requestProfileChanges, DEFAULT_NOTIFY, type ChangeField, type NotifyPrefs, type SavedTraveller } from '../../services/api/myProfile';
import type { MyBooking, MyPayment } from '../../services/api/myBookings';
import { PAYMENT_LABEL, balanceOf, dateLine, isActiveUpcoming, isCancelled, isPast, money, statusOf, type ViewProps } from './helpers';
import { ChangeDetailsNote, EmptyTab, MotivationCard, PersonCard, Pill, ProgressBar, Thumb } from './parts';
import { CopyButton, ResponsiveSheet } from './extras';
import { inputClass } from './extrasUtils';
import { actionClass } from './actionStyles';
import ContactFields from '../../components/ui/ContactFields';
import { focusFirstContactError, validateContact, type ContactValues } from '../../utils/contactValidation';

/** `flat` drops the card: phone screens that hold a single form sit straight on the page. */
const Card = ({ children, flat }: { children: ReactNode; flat?: boolean }) => <section className={flat ? undefined : 'account-card rounded-lg bg-white p-4 shadow-card sm:p-5'}>{children}</section>;
const H = ({ children }: { children: ReactNode }) => <h3 className="mb-2 font-display text-lg font-bold text-dark">{children}</h3>;

/* ---------- payments ---------- */

function PaymentsTab({ bookings }: Pick<ViewProps, 'bookings'>) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  // Trips that need attention (upcoming, not cancelled) start open; finished and cancelled ones start folded.
  const withPayments = bookings.filter((b) => b.payments.length > 0);
  const rank = (b: MyBooking) => (isCancelled(b) ? 2 : isPast(b) ? 1 : 0);
  const trips = [...withPayments].sort((x, y) => rank(x) - rank(y) || (y.start_date ?? '').localeCompare(x.start_date ?? ''));
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(trips.filter((b) => rank(b) === 0).map((b) => b.id)));
  const toggle = (id: string) => setOpenIds((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const all = withPayments.flatMap((b) => b.payments);
  const paid = all.filter((p) => p.status === 'paid' && p.payment_type !== 'refund').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const refunded = all.filter((p) => p.payment_type === 'refund').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  if (trips.length === 0) return <EmptyTab text="No payments yet. They will show up here after your first payment." motivate={bookings.length === 0 ? 'payments' : undefined} />;

  async function receipt(b: MyBooking, p: MyPayment) {
    if (busy) return;
    setBusy(p.id);
    try {
      const { downloadReceiptPdf } = await import('../../utils/customerReceiptPdf');
      await downloadReceiptPdf(b);
    } catch (err) {
      console.error('Receipt failed', err);
      toast.error("Couldn't create the invoice. Please try again.");
    } finally { setBusy(null); }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Card><p className="text-xs text-dark-muted">Total paid</p><p className="font-display text-xl font-bold text-dark">{money(paid)}</p></Card>
        <Card><p className="text-xs text-dark-muted">Refunded</p><p className="font-display text-xl font-bold text-dark">{money(refunded)}</p></Card>
      </div>

      {trips.map((b) => {
        const open = openIds.has(b.id);
        const total = Number(b.total_amount) || 0;
        const balance = balanceOf(b);
        const cancelled = isCancelled(b);
        const st = statusOf(b);
        return (
          <section key={b.id} className="account-card overflow-hidden rounded-lg bg-white shadow-card">
            <button type="button" onClick={() => toggle(b.id)} aria-expanded={open} className="account-pad block w-full p-4 text-left active:bg-background-warm/50 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <Pill tone={st.tone}>{st.label}</Pill>
                  <h3 className="mt-1.5 break-words font-display text-base font-bold leading-snug text-dark">{b.trip_title ?? 'Ulaa trip'}</h3>
                  <p className="text-xs text-dark-muted">{dateLine(b)}{b.booking_id ? ` · ${b.booking_id}` : ''}</p>
                </div>
                {open ? <CaretUp size={18} className="mt-1 shrink-0 text-dark-muted" aria-hidden="true" /> : <CaretDown size={18} className="mt-1 shrink-0 text-dark-muted" aria-hidden="true" />}
              </div>
              {!cancelled && total > 0 && (
                <div className="mt-3">
                  <div className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-sm">
                    <span className="font-semibold text-dark">{money(b.amount_paid)} paid</span>
                    <span className={balance > 0 ? 'font-semibold text-dark' : 'text-success-fg'}>{balance > 0 ? `${money(balance)} to pay` : 'Fully paid'}</span>
                  </div>
                  <ProgressBar paid={Number(b.amount_paid) || 0} total={total} />
                </div>
              )}
              {cancelled && <p className="mt-2 text-body text-dark">Refunded <span className="font-semibold">{money(b.refund_amount)}</span></p>}
            </button>

            {open && (
              <ul className="divide-y divide-background-warm border-t border-background-warm">
                {b.payments.map((p) => (
                  <li key={p.id} className="account-pad px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-words text-body font-semibold text-dark">{PAYMENT_LABEL[p.payment_type] ?? p.payment_type}</p>
                      <p className={`shrink-0 text-sm font-bold ${p.payment_type === 'refund' ? 'text-success-fg' : 'text-dark'}`}>{p.payment_type === 'refund' ? '+' : ''}{money(p.amount)}</p>
                    </div>
                    <p className="mt-0.5 break-words text-xs text-dark-muted">
                      {formatDate(p.paid_at, { month: 'short' })}{p.payment_method ? ` · ${p.payment_method.toUpperCase()}` : ''}
                    </p>
                    {p.invoice_number && <p className="break-all text-xs text-dark-muted">Invoice {p.invoice_number}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {p.status === 'pending' && <Pill tone="warning">Unpaid invoice</Pill>}
                      {p.status === 'paid' && (
                        <button
                          type="button"
                          onClick={() => { void receipt(b, p); }}
                          disabled={busy === p.id}
                          className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border-2 border-primary text-primary transition-colors hover:bg-primary hover:text-white px-3 text-xs font-button font-semibold disabled:opacity-60 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px]"
                        >
                          <FileArrowDown size={16} aria-hidden="true" /> {busy === p.id ? 'Preparing…' : 'Download invoice'}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <p className="text-xs text-dark-muted">Need an official GST invoice? <a className="font-semibold text-primary underline" href={getWhatsAppLink(WHATSAPP_NUMBER, 'Hi! I need an invoice for my booking.')} target="_blank" rel="noopener noreferrer">Message us</a> with your booking ID.</p>
    </div>
  );
}

/* ---------- photos ---------- */

function PhotosTab({ bookings }: Pick<ViewProps, 'bookings'>) {
  const albums = bookings.filter((b) => !isCancelled(b) && isPast(b) && b.album_published && b.trip_slug);
  const seen = new Set<string>();
  const unique = albums.filter((b) => (seen.has(b.trip_slug!) ? false : (seen.add(b.trip_slug!), true)));
  if (unique.length === 0) return <EmptyTab text="Photo albums from your past trips will appear here once we publish them." motivate={bookings.length === 0 ? 'photos' : undefined} />;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {unique.map((b) => (
        <Link key={b.trip_slug} to={`/completed-trips/${b.trip_slug}`} className="account-card group block overflow-hidden rounded-lg bg-white shadow-card">
          <Thumb src={b.cover_image} crop={b.cover_image_crop} alt="" className="h-40 w-full !rounded-md" />
          <div className="account-pad flex items-center gap-2 p-3">
            <Camera size={18} className="shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold text-dark group-hover:text-primary">{b.trip_title ?? 'Ulaa trip'}</p>
              {b.start_date && <p className="text-xs text-dark-muted">{formatDate(b.start_date, { month: 'short' })}</p>}
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

/* ---------- saved travellers ---------- */

const blankTraveller = (): SavedTraveller => ({ id: '', full_name: '', age: '', phone: '', email: '', city: '', emergency_contact: '' });
const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `t${Date.now()}${Math.random().toString(16).slice(2)}`);
const personKey = (name: string, phone: string) => `${name.trim().toLowerCase()}|${phone.replace(/\D/g, '')}`;

function TravellerForm({ initial, onSave, onClose }: { initial: SavedTraveller | null; onSave: (t: SavedTraveller) => Promise<void>; onClose: () => void }) {
  const [t, setT] = useState<SavedTraveller>(initial ?? blankTraveller());
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  async function submit() {
    setAttempted(true);
    const errors = validateContact(t);
    if (Object.keys(errors).length > 0) { focusFirstContactError(bodyRef.current, errors); return; }
    setBusy(true);
    await onSave({
      ...t, id: t.id || newId(),
      full_name: t.full_name.trim(), age: t.age.trim(), city: t.city.trim(),
      phone: t.phone.trim(), email: t.email.trim(), emergency_contact: t.emergency_contact.trim(),
    });
    setBusy(false);
    onClose();
  }

  return (
    <ResponsiveSheet
      open
      onClose={onClose}
      title={initial ? 'Edit traveller' : 'Add a traveller'}
      footer={<Button variant="primary" size="md" fullWidth onClick={() => { void submit(); }} disabled={busy}>{busy ? 'Saving…' : 'Save traveller'}</Button>}
    >
      <div ref={bodyRef} className="pb-2">
        <ContactFields values={t} onChange={(patch) => setT((x) => ({ ...x, ...patch }))} showAllErrors={attempted} inputClass={inputClass} />
      </div>
    </ResponsiveSheet>
  );
}

function TravellersTab({ people, profile, updateProfile, joinedNone }: Pick<ViewProps, 'people' | 'profile' | 'updateProfile'> & { joinedNone: boolean }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<SavedTraveller | 'new' | null>(null);
  const known = new Set(people.map((p) => p.key));
  const saved = (profile.data.travellers ?? []).filter((t) => !known.has(personKey(t.full_name, t.phone)));

  function bookWith(p: RebookPerson) {
    setRebookPrefill(p);
    toast.info(`Pick a trip and we'll fill in ${p.full_name.split(' ')[0]}'s details.`);
    navigate('/trips');
  }

  async function save(t: SavedTraveller) {
    const list = profile.data.travellers ?? [];
    const next = list.some((x) => x.id === t.id) ? list.map((x) => (x.id === t.id ? t : x)) : [...list, t];
    if (!(await updateProfile({ travellers: next }))) toast.error("Couldn't save. Please try again.");
    else toast.success('Traveller saved');
  }
  async function remove(t: SavedTraveller) {
    if (!(await updateProfile({ travellers: (profile.data.travellers ?? []).filter((x) => x.id !== t.id) }))) toast.error("Couldn't remove. Please try again.");
  }

  const row = (key: string, name: string, sub: string, onBook: () => void, extra?: ReactNode) => (
    <li key={key} className="account-pad flex items-center gap-3 px-4 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-display text-sm font-bold text-primary" aria-hidden="true">{name.trim()[0]?.toUpperCase() ?? '?'}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-dark">{name}</p>
        <p className="truncate text-xs text-dark-muted">{sub}</p>
      </div>
      {extra}
      <button type="button" onClick={onBook} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${actionClass('tonal')} !h-9 shrink-0`}>Book a trip</button>
    </li>
  );

  return (
    <div className="space-y-3">
      <p className="text-body text-dark-muted">Booking for family or friends? Save them once here. Tap “Book a trip” and their name and contact details fill in the booking form. Food choice is asked per trip.</p>
      {people.length + saved.length === 0 ? <EmptyTab text="No saved travellers yet." motivate={joinedNone ? 'travellers' : undefined} /> : (
        <ul className="account-card divide-y divide-background-warm overflow-hidden rounded-lg bg-white shadow-card">
          {people.map((p) => row(p.key, p.full_name, `From your bookings${p.city ? ` · ${p.city}` : ''}`, () => bookWith(p)))}
          {saved.map((t) => row(t.id, t.full_name, [t.city, t.phone].filter(Boolean).join(' · ') || 'Saved traveller', () => bookWith(t), (
            <span className="flex shrink-0 gap-1">
              <button type="button" onClick={() => setEditing(t)} className="flex h-9 w-9 items-center justify-center rounded-full text-dark-muted hover:bg-background-warm outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] min-w-[44px]" aria-label={`Edit ${t.full_name}`}><PencilSimple size={16} aria-hidden="true" /></button>
              <button type="button" onClick={() => { void remove(t); }} className="flex h-9 w-9 items-center justify-center rounded-full text-dark-muted hover:bg-background-warm outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] min-w-[44px]" aria-label={`Remove ${t.full_name}`}><Trash size={16} aria-hidden="true" /></button>
            </span>
          )))}
        </ul>
      )}
      <Button variant="outline" size="md" onClick={() => setEditing('new')}><UserPlus size={18} aria-hidden="true" /> Add family or a friend</Button>
      {editing && <TravellerForm initial={editing === 'new' ? null : editing} onSave={save} onClose={() => setEditing(null)} />}
    </div>
  );
}

/* ---------- refer & earn ---------- */

function RewardsTab({ profile }: Pick<ViewProps, 'profile'>) {
  const code = profile.referral_code;
  const credits = profile.referral_credits;
  const share = `Join me on an Ulaa trip! Mention my code ${code} when you book: ${window.location.origin}/trips`;
  return (
    <div className="space-y-3">
      <Card>
        <div className="flex items-center gap-2"><Gift size={22} className="text-primary" aria-hidden="true" /><H>Your referral code</H></div>
        {code ? (
          <>
            <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 px-4 py-3">
              <span className="font-display text-2xl font-bold tracking-widest text-primary-dark">{code}</span>
              <CopyButton text={code} label="Copy code" toastText="Code copied" />
            </div>
            <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener noreferrer" className={`${actionClass('whatsapp', { full: true })} mt-3`}>
              <ShareNetwork size={18} aria-hidden="true" /> Share on WhatsApp
            </a>
          </>
        ) : <p className="text-body text-dark-muted">Your code isn't ready yet. Please try again in a moment.</p>}
      </Card>
      <Card>
        <p className="text-xs text-dark-muted">Rewards earned</p>
        <p className="font-display text-2xl font-bold text-dark">{money(credits)}</p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-dark">
          <li>Share your code with a friend.</li>
          <li>They mention it when they book with us.</li>
          <li>After their trip, our team adds your reward here.</li>
        </ol>
        <p className="mt-3 text-xs text-dark-muted">Not sure about the current reward? <a className="font-semibold text-primary underline" href={getWhatsAppLink(WHATSAPP_NUMBER, `Hi! What is the referral reward? My code is ${code ?? ''}.`)} target="_blank" rel="noopener noreferrer">Ask us</a>.</p>
      </Card>
    </div>
  );
}

/* ---------- profile: contact, notifications, request a change ---------- */

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0"><p className="text-body font-medium text-dark">{label}</p>{hint && <p className="text-xs text-dark-muted">{hint}</p>}</div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-primary' : 'bg-dark-muted/30'}`}
      >
        <span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-card transition-transform ${on ? 'translate-x-5' : ''}`} />
      </button>
    </div>
  );
}

const FIELD_LABEL: Record<string, string> = {
  name: 'Name', age: 'Age', city: 'City', phone: 'Phone', email: 'Email', emergency_contact: 'Emergency number',
};

function NotificationsCard({ profile, updateProfile, flat }: Pick<ViewProps, 'profile' | 'updateProfile'> & { flat?: boolean }) {
  const toast = useToast();
  const notify: NotifyPrefs = { ...DEFAULT_NOTIFY, ...(profile.data.notify ?? {}) };
  async function setNotify(patch: Partial<NotifyPrefs>) {
    if (!(await updateProfile({ notify: { ...notify, ...patch } }))) toast.error("Couldn't save. Please try again.");
  }
  return (
    <Card flat={flat}>
      {!flat && <H>Notifications</H>}
      <div className="divide-y divide-background-warm">
        <Switch on={notify.payments} onChange={(v) => { void setNotify({ payments: v }); }} label="Payment reminders" hint="Balance due dates" />
        <Switch on={notify.tripUpdates} onChange={(v) => { void setNotify({ tripUpdates: v }); }} label="Trip updates" hint="Meeting point, timings, what to carry" />
        <Switch on={notify.offers} onChange={(v) => { void setNotify({ offers: v }); }} label="Offers and new trips" />
      </div>
      <label className="mt-3 block"><span className="mb-1 block text-xs font-semibold text-dark-muted">Reach me on</span>
        <AppSelect className="w-full" aria-label="Reach me on" value={notify.channel} onChange={(e) => { void setNotify({ channel: e.target.value as NotifyPrefs['channel'] }); }}>
          <option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="both">WhatsApp and email</option>
        </AppSelect>
      </label>
    </Card>
  );
}

function ProfileTab({ phone, ...p }: ViewProps & { phone?: boolean }) {
  const toast = useToast();
  const first = p.people[0];
  const saved = p.profile.data.contact;
  const meta = (p.user.user_metadata ?? {}) as { full_name?: string; name?: string };
  const [c, setC] = useState<ContactValues>({
    full_name: saved?.name ?? first?.full_name ?? meta.full_name ?? meta.name ?? '',
    age: saved?.age ?? (first?.age != null ? String(first.age) : ''),
    city: saved?.city ?? first?.city ?? '',
    phone: saved?.phone ?? first?.phone ?? '',
    email: saved?.email ?? first?.email ?? p.user.email ?? '',
    emergency_contact: saved?.emergency_contact ?? first?.emergency_contact ?? '',
  });
  const [attempted, setAttempted] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const upcoming = p.bookings.filter(isActiveUpcoming);
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [noBooking, setNoBooking] = useState(false);

  /** Same checks, same messages and same order as the "Pack your bags" form. Returns false (and points at the first problem) if anything is wrong. */
  function checkDetails(): boolean {
    setAttempted(true);
    const errors = validateContact(c);
    if (Object.keys(errors).length === 0) return true;
    focusFirstContactError(formRef.current, errors);
    toast.error('Please fix the highlighted details.');
    return false;
  }
  const contactToSave = () => ({ name: c.full_name.trim(), age: c.age.trim(), city: c.city.trim(), phone: c.phone.trim(), email: c.email.trim(), emergency_contact: c.emergency_contact.trim() });

  async function saveContact() {
    if (!checkDetails()) return;
    setBusy(true);
    const ok = await p.updateProfile({ contact: contactToSave() });
    setBusy(false);
    if (ok) toast.success('Contact details saved'); else toast.error("Couldn't save. Please try again.");
  }
  /** What the form holds now, field by field, against what a booking holds. Only fields that differ are sent. */
  const typed: Record<Exclude<ChangeField, 'other'>, string> = { name: c.full_name.trim(), age: c.age.trim(), city: c.city.trim(), phone: c.phone.trim(), email: c.email.trim(), emergency_contact: c.emergency_contact.trim() };
  const onBooking = (b: MyBooking, f: keyof typeof typed): string => {
    const v = f === 'name' ? b.full_name : f === 'age' ? b.age : f === 'city' ? b.city : f === 'phone' ? b.phone : f === 'email' ? b.email : b.emergency_contact;
    return v == null ? '' : String(v).trim();
  };
  const same = (f: keyof typeof typed, a: string, b: string) => (f === 'phone' ? a.replace(/\D/g, '') === b.replace(/\D/g, '') : a.toLowerCase() === b.toLowerCase());
  const changesFor = (list: MyBooking[]) => (Object.keys(typed) as (keyof typeof typed)[])
    .filter((f) => typed[f] && list.some((b) => !same(f, typed[f], onBooking(b, f))))
    .map((f) => ({ field: f, value: typed[f] }));

  function requestChange() {
    setSent(null);
    setNoBooking(false);
    if (!checkDetails()) return;
    // No upcoming booking (a new account, or only past trips): the request goes to our team on its own, tied to the account.
    if (upcoming.length === 0) { void sendProfile(); return; }
    if (changesFor(upcoming).length === 0) return toast.info('Change a detail above first, then tap Request change.');
    if (upcoming.length === 1) { void send(upcoming); return; }
    setPicked(new Set(upcoming.filter((b) => changesFor([b]).length > 0).map((b) => b.id)));
    setChoosing(true);
  }
  /** For someone with no booking yet: keeps the details on the account and sends them to our team in one go. */
  async function sendProfile() {
    if (sending) return;
    const changes = (Object.keys(typed) as (keyof typeof typed)[]).filter((f) => typed[f]).map((f) => ({ field: f, value: typed[f] }));
    if (changes.length === 0) return;
    setSending(true);
    try {
      await p.updateProfile({ contact: contactToSave() });
      await requestProfileChanges(changes);
      setSent(`Sent to our team: ${changes.map((x) => FIELD_LABEL[x.field]).join(', ')}. We'll confirm once it's done.`);
    } catch (err) {
      console.error('Profile change request failed', err);
      setNoBooking(true);
      toast.error("Couldn't send the request. Please try again, or message us on WhatsApp.");
    } finally { setSending(false); }
  }
  async function send(list: MyBooking[]) {
    const changes = changesFor(list);
    if (list.length === 0 || changes.length === 0 || sending) return;
    setSending(true);
    try {
      await requestBookingChanges(list.map((b) => b.id), changes);
      setChoosing(false);
      setSent(`Sent to our team for ${[...new Set(list.map((b) => b.trip_title ?? 'your trip'))].join(', ')}: ${changes.map((x) => FIELD_LABEL[x.field]).join(', ')}. We'll confirm once it's done.`);
    } catch (err) {
      console.error('Booking change request failed', err);
      toast.error("Couldn't send the request. Please try again, or message us on WhatsApp.");
    } finally { setSending(false); }
  }
  return (
    <div className="space-y-4">
      <Card flat={phone}>
        <H>My contact details</H>
        {phone && <p className="-mt-1 mb-3 text-xs text-dark-muted">Fill once. We use these for your bookings.</p>}
        {!phone && <p className="mb-3 text-xs text-dark-muted">Saved on your account and used to fill future booking forms. Signed in as {p.user.email}. To change details on an existing booking, send a request below.</p>}
        {!phone && p.bookings.length === 0 && <div className="mb-3"><MotivationCard k="details" browse={false} flat /></div>}
        <div ref={formRef}>
          <ContactFields values={c} onChange={(patch) => setC((x) => ({ ...x, ...patch }))} showAllErrors={attempted} inputClass={inputClass} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="primary" size="md" fullWidth onClick={() => { void saveContact(); }} disabled={busy}>{busy ? 'Saving…' : 'Save details'}</Button>
          <Button variant="outline" size="md" fullWidth onClick={requestChange} disabled={sending}>{sending ? 'Sending…' : 'Request change'}</Button>
        </div>
        {!phone && <p className="mt-2 text-meta text-dark-muted">“Save details” keeps these on your account. “Request change” sends them to our team{upcoming.length > 0 ? ' to update on your upcoming booking' : ''}.</p>}

        {sent && <p role="status" className="mt-3 rounded-lg border border-success-border bg-success-bg px-3 py-2 text-body text-success-fg">{sent}</p>}
        {noBooking && <div className="mt-3"><ChangeDetailsNote /></div>}

        {/* Only when there are several upcoming trips: pick which ones, right here, no pop-up */}
        {choosing && (
          <div className="mt-3 space-y-3 rounded-lg bg-background p-3">
            <p className="text-body font-semibold text-dark">Which trips should this apply to?</p>
            <div className="flex flex-wrap gap-2">
              {upcoming.map((b) => {
                const on = picked.has(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPicked((cur) => { const n = new Set(cur); if (n.has(b.id)) n.delete(b.id); else n.add(b.id); return n; })}
                    className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 max-w-full truncate rounded-md border-2 px-3 py-1.5 text-xs font-button font-semibold transition-colors ${on ? 'border-primary bg-primary text-white' : 'border-background-warm bg-white text-dark'}`}
                  >
                    {b.trip_title ?? 'Ulaa trip'}{b.booking_id ? ` · ${b.booking_id}` : ''}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-dark-muted">Changing: {changesFor(upcoming).map((x) => FIELD_LABEL[x.field]).join(', ')}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="md" fullWidth onClick={() => setChoosing(false)}>Cancel</Button>
              <Button variant="primary" size="md" fullWidth disabled={picked.size === 0 || sending} onClick={() => { void send(upcoming.filter((b) => picked.has(b.id))); }}>{sending ? 'Sending…' : 'Send to team'}</Button>
            </div>
          </div>
        )}
      </Card>

      {!phone && <NotificationsCard {...p} />}

      {p.people.length > 0 && (
        <div className="space-y-3">
          <H>As given on your bookings</H>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 [&>*]:min-w-0">{p.people.map((person) => <PersonCard key={person.key} p={person} />)}</div>
        </div>
      )}
      {!phone && <button type="button" onClick={p.onShowGuide} className="text-sm font-semibold text-primary underline outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">How does My Account work?</button>}
    </div>
  );
}

/** Body of every tab that is not a list of bookings. Shared by the phone and desktop layouts. */
export function ExtraTabBody({ phone, ...p }: ViewProps & { phone?: boolean }) {
  if (!p.data) return null;
  switch (p.tab) {
    case 'payments': return <PaymentsTab bookings={p.bookings} />;
    case 'photos': return <PhotosTab bookings={p.bookings} />;
    case 'travellers': return <TravellersTab people={p.people} profile={p.profile} updateProfile={p.updateProfile} joinedNone={p.bookings.length === 0} />;
    case 'rewards': return <RewardsTab profile={p.profile} />;
    case 'details': return <ProfileTab {...p} phone={phone} />;
    case 'notifications': return <NotificationsCard profile={p.profile} updateProfile={p.updateProfile} flat={phone} />;
    default: return null;
  }
}

