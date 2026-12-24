// Pure helpers for the Collaboration & Income Tracker. They mirror the
// formulas of the original Google Sheets blueprint:
//   Total Deal Value = Collaboration Fee + Ad Rights Fee
//   Total Received   = Advance Received + Other Payments Received
//   Balance Due      = MAX(0, Total Deal Value - Total Received)
//   Month            = month of the Go Live Date
//   Ad rights expiry = Usage Start Date + duration in days - 1 (blank when Unlimited)
// Barter (product / stay / experience instead of cash) is kept apart from all of the above:
//   Barter Value     = retail value of what the brand gives, only for Barter and Hybrid deals
//   It is never added to Total Deal Value, Total Received, Balance Due or the monthly income,
//   so a barter deal can never show as "unpaid".
// Ad spend (your own money boosting the post) is a cost:
//   Net after ads = Total Deal Value - Ad Spend (can be negative, e.g. a boosted barter deal)
// Dates are plain 'YYYY-MM-DD' strings, handled in local time so nothing shifts by a day.
import type { CreatorCollaboration } from '../../types/types-index';

export const DELIVERABLE_SUGGESTIONS = ['Reel', 'Story', 'Carousel', 'Static Post', 'UGC', 'Video'];
export const AD_RIGHTS_OPTIONS = ['Yes', 'No', 'To Be Confirmed'];
export const AD_RIGHTS_TYPES = ['Organic', 'Meta Ads', 'Whitelisting', 'Other'];
export const AD_RIGHTS_DURATIONS = ['30 Days', '60 Days', '90 Days', '180 Days', '365 Days', 'Unlimited'];
export const USAGE_STATUSES = ['Not Started', 'Active', 'Expired', 'Renewal Requested'];
const PAYMENT_STATUSES = ['Not Received', 'Partial', 'Paid'] as const;
type PaymentStatus = typeof PAYMENT_STATUSES[number];

/** Paid = cash only, Barter = product / service only, Hybrid = cash plus product / service. */
export const DEAL_TYPES = ['Paid', 'Barter', 'Hybrid'] as const;
export type DealType = typeof DEAL_TYPES[number];
export const DEAL_TYPE_LABELS: Record<DealType, string> = {
  Paid: 'Paid (cash)',
  Barter: 'Barter (product / service)',
  Hybrid: 'Hybrid (cash + barter)',
};
export const BARTER_STATUSES = ['Not Received', 'Received'] as const;
export const BARTER_ITEM_SUGGESTIONS = ['Product', 'Hotel / Resort Stay', 'Meal / Dining', 'Experience', 'Service', 'Gift Card'];

/** Ad rights expiring within this many days are flagged "Expiring Soon". */
const EXPIRING_SOON_DAYS = 30;

const pad = (n: number) => String(n).padStart(2, '0');

function parseISO(iso: string): Date | null {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function toISO(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO(): string {
  return toISO(new Date());
}

export const totalDealValue = (c: CreatorCollaboration) => (c.collaboration_fee || 0) + (c.ad_rights_fee || 0);
export const totalReceived = (c: CreatorCollaboration) => (c.advance_received || 0) + (c.other_payments_received || 0);
export const balanceDue = (c: CreatorCollaboration) => Math.max(0, totalDealValue(c) - totalReceived(c));

export const adSpend = (c: CreatorCollaboration) => c.ad_spend || 0;
export const netAfterAds = (c: CreatorCollaboration) => totalDealValue(c) - adSpend(c);

export function dealType(c: CreatorCollaboration): DealType {
  return c.deal_type === 'Barter' || c.deal_type === 'Hybrid' ? c.deal_type : 'Paid';
}
export const hasBarter = (c: CreatorCollaboration) => dealType(c) !== 'Paid';
/** Retail value of the barter. Zero for Paid deals, even if a stale value is stored. */
export const barterValue = (c: CreatorCollaboration) => (hasBarter(c) ? c.barter_value || 0 : 0);
export const barterPending = (c: CreatorCollaboration) => hasBarter(c) && c.barter_status !== 'Received';

function paymentStatus(c: CreatorCollaboration): PaymentStatus {
  const received = totalReceived(c);
  if (received <= 0) return 'Not Received';
  return balanceDue(c) === 0 ? 'Paid' : 'Partial';
}

/** Ad-rights share of what has been received. Payments are applied to the
 *  collaboration fee first, so only the excess counts toward ad rights. */
export function adRightsReceived(c: CreatorCollaboration): number {
  return Math.min(c.ad_rights_fee || 0, Math.max(0, totalReceived(c) - (c.collaboration_fee || 0)));
}

/** 'YYYY-MM' of the go-live date, or null when there is none. */
export function monthKey(c: CreatorCollaboration): string | null {
  return c.go_live_date ? c.go_live_date.slice(0, 7) : null;
}

export function monthLabel(key: string, style: 'short' | 'long' = 'short'): string {
  const [y, m] = key.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  return style === 'short'
    ? `${date.toLocaleDateString('en-IN', { month: 'short' })}-${y}`
    : date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/** Financial year (April to March) that a 'YYYY-MM' key falls in, as its starting year. */
export function financialYearOf(key: string): number {
  const [y, m] = key.split('-').map(Number);
  return m >= 4 ? y : y - 1;
}

export const financialYearLabel = (startYear: number) => `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;

/** The 12 month keys of a financial year, April first. */
export function financialYearMonths(startYear: number): string[] {
  return Array.from({ length: 12 }, (_, i) => {
    const month = ((3 + i) % 12) + 1;
    const year = month >= 4 ? startYear : startYear + 1;
    return `${year}-${pad(month)}`;
  });
}

/** Last day of the usage window, or null when unknown or Unlimited. */
export function adRightsExpiry(c: CreatorCollaboration): string | null {
  if (!c.usage_start_date || !c.ad_rights_duration || c.ad_rights_duration === 'Unlimited') return null;
  const days = parseInt(c.ad_rights_duration, 10);
  const start = parseISO(c.usage_start_date);
  if (!days || !start) return null;
  start.setDate(start.getDate() + days - 1);
  return toISO(start);
}

export type ExpiryReminder = 'Expired' | 'Expiring Soon' | 'Active' | 'Unlimited' | '';

export function expiryReminder(c: CreatorCollaboration, today = todayISO()): ExpiryReminder {
  if (c.ad_rights_duration === 'Unlimited') return c.usage_start_date ? 'Unlimited' : '';
  const expiry = adRightsExpiry(c);
  if (!expiry) return '';
  if (expiry < today) return 'Expired';
  const soon = parseISO(today);
  if (soon) soon.setDate(soon.getDate() + EXPIRING_SOON_DAYS);
  return soon && expiry <= toISO(soon) ? 'Expiring Soon' : 'Active';
}

/** What the status badge shows. A pure barter deal has no cash to collect, so it shows whether the
 *  barter arrived instead of a misleading "Not Received" cash status. Hybrid deals show their cash
 *  status (the barter side is shown beside it). */
export type CollabStatus = PaymentStatus | 'Barter Pending' | 'Barter Received';
export const COLLAB_STATUSES: CollabStatus[] = [...PAYMENT_STATUSES, 'Barter Pending', 'Barter Received'];

export function collabStatus(c: CreatorCollaboration): CollabStatus {
  if (dealType(c) === 'Barter') return c.barter_status === 'Received' ? 'Barter Received' : 'Barter Pending';
  return paymentStatus(c);
}
