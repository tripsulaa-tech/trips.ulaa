import { pillBtn, pillGroup } from '../components/ui/pillTabs';
export const money = (n: number) =>
  n.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  });
export const field =
  'bg-background border-2 border-background-warm rounded-md px-3 py-2 min-w-0 text-sm font-body max-w-full outline-none focus:border-primary';
/** Square icon button used in the page header strip of Daily Desk and My Earnings (Refresh etc.). */
export const deskIconBtn =
  'shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-md border-2 border-background-warm bg-white text-dark hover:border-primary/40 hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1';
/** Segmented switch (Mine / Unclaimed / Team, and the My Earnings tabs): one look on both pages. */
export const segGroup = pillGroup;
export const segBtn = (on: boolean) => pillBtn(on) + ' inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1';
export const action =
  'inline-flex items-center justify-center gap-1.5 rounded-md border-2 border-transparent bg-background-warm text-dark hover:bg-primary/10 font-button font-semibold text-sm px-3 py-2 whitespace-nowrap disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1'
export const outlineBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-md border-2 border-primary text-primary hover:bg-primary hover:text-white font-button font-semibold text-sm px-3 py-2 whitespace-nowrap disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1';
export const primary =
  'inline-flex items-center justify-center rounded-md border-2 border-primary bg-primary text-white hover:bg-primary-dark shadow-warm font-button font-semibold text-sm px-4 py-2 whitespace-nowrap disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1';
/** One 36px control height on phones too, for dropdowns and the credit / handler pickers. */
export const compactFields =
  '[&_button[role=combobox]]:!h-9 [&_button[role=combobox]]:!min-h-9';
export const fillPicker =
  'min-w-0 [&_button]:w-full [&_button]:!h-9 [&_button]:!min-h-9 [&_button]:!max-w-none [&_button]:justify-between [&_button]:!px-2.5 sm:[&_button]:w-36';
export const card =
  'bg-white text-dark shadow-card rounded-lg p-4 sm:p-5 space-y-3 text-sm';
export type Seller = {
  user_id: string;
  name: string;
  enabled: boolean;
  referral_code: string;
};
export type Finance = {
  trip: string;
  revenue: number;
  costs: number;
  seats: number;
  rate: number;
  final: boolean;
  published: string;
};
export type Credit = {
  id: string;
  full_name: string;
  trip_id: string;
  trip_title: string;
  booking_id: string;
  group_size: number;
  group_seq: number;
  creator: string;
  seller: string;
  handler: string;
  claimant: string;
  claim: string;
  decision: string;
  origin: string;
  state: string;
  fully_paid: boolean;
  amount: number;
  paid: number;
  settled: string;
  reference: string;
  finance: Finance | null;
  events:
    | {
        actor: string;
        target: string;
        action: string;
        note: string;
        happened: string;
      }[]
    | null;
};
export type Hub = {
  admin: boolean;
  me: string;
  team: Seller[];
  rows: Credit[];
  trips: { title: string; slug: string; date: string }[];
};

export const chipBase =
  'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-button font-semibold whitespace-nowrap ';
export const STATE_STYLE: Record<string, string> = {
  Ready: 'bg-success-bg text-success-fg',
  Paid: 'bg-info-bg text-info-fg',
  Estimate: 'bg-warning-bg text-warning-fg',
  'Awaiting payment': 'bg-warning-bg text-warning-fg',
  'Awaiting finance': 'bg-warning-bg text-warning-fg',
  'Awaiting attendance': 'bg-warning-bg text-warning-fg',
  Excluded: 'bg-danger-bg text-danger-fg',
};
export const stateChip = (state: string) =>
  chipBase + (STATE_STYLE[state] ?? 'bg-background-warm text-dark-muted');
export const shows = (r: Credit) =>
  ['Paid', 'Ready', 'Estimate'].includes(r.state) && r.amount != null;

