import TwoActions from '../../components/ui/TwoActions';
import { useEffect, useMemo, useState } from 'react';
import { Copy, Eye, EyeSlash, PaperPlaneTilt } from '@phosphor-icons/react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { useToast } from '../../components/ui/useToast';
import { getUpcomingTrips } from '../../services/api';
import { loadBookingEmailTemplate, getCachedBookingEmailTemplate, type BookingEmailTemplate } from '../../utils/bookingEmailTemplate';
import { buildTripsEmailHtml, buildTripsText, sendTripsEmail, tripShareItem, tripsEmailSubject, type TripShareItem } from '../../utils/tripsEmail';
import type { CustomerAccount } from '../../services/api/adminAccounts';

interface Props {
  account: CustomerAccount | null;
  onClose: () => void;
}

/** Mounted fresh for each account (keyed), so every open starts with a clean list and an empty note. */
export default function SendTripsModal({ account, onClose }: Props) {
  return account ? <SendTripsDialog key={account.user_id} account={account} onClose={onClose} /> : null;
}

const textareaClass =
  'w-full px-3 py-2.5 rounded-md border-2 border-background-warm bg-background font-body text-sm text-dark placeholder-dark-muted/75 outline-none focus:border-primary focus:bg-white';

/** Lets an admin send the upcoming trips to someone who signed in on the website: as an email, or as text to paste into WhatsApp. */
function SendTripsDialog({ account, onClose }: { account: CustomerAccount; onClose: () => void }) {
  const toast = useToast();
  const [items, setItems] = useState<TripShareItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [note, setNote] = useState('');
  const [template, setTemplate] = useState<BookingEmailTemplate>(() => getCachedBookingEmailTemplate());
  const [showPreview, setShowPreview] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getUpcomingTrips()
      .then(trips => {
        if (cancelled) return;
        const list = trips.map(tripShareItem);
        setItems(list);
        // Everything people can still book is ticked; full and coming-soon trips are left for the admin to add.
        setSelected(new Set(list.filter(i => !i.comingSoon && i.seatsLeft > 0).map(i => i.id)));
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    loadBookingEmailTemplate().then(t => { if (!cancelled) setTemplate(t); }).catch(() => { /* the cached look is fine */ });
    return () => { cancelled = true; };
  }, []);

  const chosen = useMemo(() => (items ?? []).filter(i => selected.has(i.id)), [items, selected]);
  const name = account.booking_name || account.full_name;
  const subject = chosen.length ? tripsEmailSubject(chosen) : '';
  const html = useMemo(() => (chosen.length ? buildTripsEmailHtml(chosen, template, name, note) : ''), [chosen, template, name, note]);

  const toggle = (id: string) =>
    setSelected(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const send = async () => {
    if (chosen.length === 0) return;
    setSending(true);
    try {
      await sendTripsEmail(account.email, subject, html);
      toast.success(`Trip details sent to ${account.email}`);
      onClose();
    } catch (err) {
      console.error(err);
      toast.error(`Couldn't send the email: ${err instanceof Error ? err.message : 'unknown error'}`);
    } finally {
      setSending(false);
    }
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(buildTripsText(chosen, name, note));
      toast.success('Copied. Paste it into WhatsApp or a message.');
    } catch {
      toast.error("Couldn't copy. Select the text manually instead.");
    }
  };

  return (
    <Modal
      isOpen
      onClose={() => { if (!sending) onClose(); }}
      title="Send upcoming trips"
      size="lg"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><TwoActions footer>
          <Button variant="outline" size="md" onClick={onClose} disabled={sending}>Cancel</Button>
          <Button variant="primary" size="md" onClick={send} loading={sending} disabled={chosen.length === 0}><PaperPlaneTilt size={16} aria-hidden="true" /> Send email</Button>
          <Button variant="outline" size="md" onClick={copyText} disabled={chosen.length === 0 || sending}><Copy size={16} aria-hidden="true" /> Copy as text</Button>
        </TwoActions></div>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-dark-muted">
          To <span className="break-all font-semibold text-dark">{name ? `${name} · ` : ''}{account.email}</span>
        </p>

        {failed ? (
          <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger-fg">Couldn't load the upcoming trips. Close this and try again.</p>
        ) : items === null ? (
          <p className="py-6 text-center text-sm text-dark-muted" role="status">Loading trips…</p>
        ) : items.length === 0 ? (
          <p className="rounded-md bg-background-warm/60 px-3 py-4 text-center text-sm text-dark-muted">There are no upcoming trips to send right now.</p>
        ) : (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-dark">Trips to include ({chosen.length} of {items.length})</legend>
            <div className="space-y-2">
              {items.map(i => (
                <label key={i.id} className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border-2 p-3 transition-colors ${selected.has(i.id) ? 'border-primary bg-primary/5' : 'border-background-warm hover:border-primary/30'}`}>
                  <input type="checkbox" checked={selected.has(i.id)} onChange={() => toggle(i.id)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-dark">{i.title}</span>
                    <span className="block text-xs text-dark-muted">{[i.dates, i.duration, i.price ? `from ${i.price}` : ''].filter(Boolean).join(' · ')}</span>
                  </span>
                  {(i.comingSoon || i.seatsLeft === 0) && (
                    <span className="shrink-0 rounded-md border border-warning-border bg-warning-bg px-2 py-0.5 text-2xs font-semibold text-warning-fg">{i.comingSoon ? 'Coming soon' : 'Full'}</span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <label htmlFor="trips-note" className="mb-1 block text-sm font-medium text-dark">Personal note</label>
          <textarea id="trips-note" rows={3} value={note} onChange={e => setNote(e.target.value)} maxLength={600} placeholder="e.g. Thanks for signing up! These are the trips with seats open. Reply here or message us if you'd like help choosing." className={textareaClass} />
        </div>

        {chosen.length > 0 && (
          <div>
            <button type="button" onClick={() => setShowPreview(v => !v)} aria-expanded={showPreview} className="flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-md text-sm font-semibold text-primary hover:underline outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
              {showPreview ? <EyeSlash size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              {showPreview ? 'Hide preview' : 'Preview email'}
            </button>
            {showPreview && (
              <div className="mt-1 overflow-hidden rounded-lg border border-background-warm">
                <p className="border-b border-background-warm bg-background-warm/40 px-3 py-2 text-xs text-dark-muted">Subject: <span className="font-medium text-dark">{subject}</span></p>
                <iframe title="Email preview" srcDoc={html} sandbox="" className="h-[420px] w-full bg-white" />
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
