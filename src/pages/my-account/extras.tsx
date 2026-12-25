import { useState, type ReactNode } from 'react';
import { Check, Copy, MapPin } from '@phosphor-icons/react';
import Modal from '../../components/ui/Modal';
import BottomSheet from '../../components/ui/BottomSheet';
import { useToast } from '../../components/ui/useToast';
import { useIsPhone } from '../../hooks/useIsPhone';
import type { MyBooking } from '../../services/api/myBookings';
import type { MyProfile, ProfileData } from '../../services/api/myProfile';
import { isActiveUpcoming } from './helpers';
import { copyText, mapsUrl, daysUntil, countdownLabel, DOC_ITEMS, docsDone } from './extrasUtils';

/** Bottom sheet on phones, dialog on desktop (same split the booking detail uses). */
export function ResponsiveSheet({ open, onClose, title, footer, children }: {
  open: boolean; onClose: () => void; title: string; footer?: ReactNode; children: ReactNode;
}) {
  const phone = useIsPhone();
  if (phone) return <BottomSheet open={open} onClose={onClose} title={title} footer={footer}>{children}</BottomSheet>;
  return <Modal isOpen={open} onClose={onClose} title={title} size="md" footer={footer}>{children}</Modal>;
}

export function CopyButton({ text, label = 'Copy', toastText = 'Copied' }: { text: string; label?: string; toastText?: string }) {
  const toast = useToast();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          toast.success(toastText);
          window.setTimeout(() => setDone(false), 1800);
        } else toast.error("Couldn't copy. Please select and copy it by hand.");
      }}
      className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border-2 border-primary text-primary transition-colors hover:bg-primary hover:text-white px-2 text-xs font-button font-semibold outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      aria-label={`${label} ${text}`}
    >
      {done ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {done ? 'Copied' : label}
    </button>
  );
}

export function MapsLink({ place, block = false }: { place: string; block?: boolean }) {
  return (
    <a
      href={mapsUrl(place)}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border-2 border-primary text-primary transition-colors hover:bg-primary hover:text-white font-button font-semibold ${block ? 'mt-2 h-10 w-full text-sm' : 'h-7 px-2 text-xs'}`}
    >
      <MapPin size={14} aria-hidden="true" /> Open in Maps
    </a>
  );
}

/** "12 days to go" for a booking that hasn't started yet. Nothing for past or cancelled trips. */
export function Countdown({ b }: { b: MyBooking }) {
  if (!isActiveUpcoming(b)) return null;
  const days = daysUntil(b.start_date);
  if (days === null || days < 0) return null;
  const tone = days <= 3 ? 'border-warning-border bg-warning-bg text-warning-fg' : 'border-info-border bg-info-bg text-info-fg';
  return <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{countdownLabel(days)}</span>;
}

/* ---------- documents checklist ---------- */

export function DocsChecklist({ b, profile, updateProfile }: {
  b: MyBooking; profile: MyProfile; updateProfile: (patch: Partial<ProfileData>) => Promise<boolean>;
}) {
  const toast = useToast();
  const ticked = profile.data.docs?.[b.id] ?? [];
  const done = docsDone(profile, b);

  async function toggle(id: string) {
    const next = ticked.includes(id) ? ticked.filter((x) => x !== id) : [...ticked, id];
    const ok = await updateProfile({ docs: { ...(profile.data.docs ?? {}), [b.id]: next } });
    if (!ok) toast.error("Couldn't save your checklist. Please try again.");
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-sm font-bold text-dark">Documents to carry</h4>
        <span className="text-xs font-semibold text-dark-muted">{done} of {DOC_ITEMS.length} ready</span>
      </div>
      <ul className="divide-y divide-background-warm rounded-lg border border-background-warm">
        {DOC_ITEMS.map((item) => {
          const on = ticked.includes(item.id);
          return (
            <li key={item.id}>
              <button type="button" role="checkbox" aria-checked={on} onClick={() => { void toggle(item.id); }} className="flex w-full items-start gap-3 px-3 py-3 text-left active:bg-background-warm/60 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${on ? 'border-primary bg-primary text-white' : 'border-dark-muted/40 bg-white'}`} aria-hidden="true">
                  {on && <Check size={14} weight="bold" />}
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-medium ${on ? 'text-dark-muted line-through' : 'text-dark'}`}>{item.label}</span>
                  <span className="block text-xs text-dark-muted">{item.hint}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
