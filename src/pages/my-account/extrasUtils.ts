import type { MyBooking } from '../../services/api/myBookings';
import type { MyProfile } from '../../services/api/myProfile';

export const inputClass =
  'w-full rounded-md border-2 border-background-warm bg-background px-3 py-2.5 font-body text-sm text-dark placeholder-dark-muted/75 outline-none transition-colors focus:border-primary focus:bg-white';

/** Copies text to the clipboard (with a fallback for older browsers) and shows a tick for a moment. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      return ok;
    } catch { return false; }
  }
}

export const mapsUrl = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

/** Whole days from today to an ISO date (0 = today, negative = past). Uses the phone's own calendar day. */
export function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86_400_000);
}

export function countdownLabel(days: number): string {
  return days === 0 ? 'Trip starts today!' : days === 1 ? 'Tomorrow!' : `${days} days to go`;
}

export const DOC_ITEMS: { id: string; label: string; hint: string }[] = [
  { id: 'id', label: 'Government photo ID', hint: 'Original plus one photocopy' },
  { id: 'form', label: 'Signed consent / indemnity form', hint: 'If our team sent you one' },
  { id: 'medical', label: 'Medical info or allergies shared', hint: 'Tell the team about anything we should know' },
  { id: 'emergency', label: 'Emergency number given', hint: 'A number we can reach during the trip' },
  { id: 'receipt', label: 'Payment receipt saved', hint: 'Download it from the Payments tab' },
  { id: 'tickets', label: 'Tickets to the meeting point', hint: 'If you are arranging your own travel' },
];

export function docsDone(profile: MyProfile, b: MyBooking): number {
  const ticked = profile.data.docs?.[b.id] ?? [];
  return DOC_ITEMS.filter((i) => ticked.includes(i.id)).length;
}
