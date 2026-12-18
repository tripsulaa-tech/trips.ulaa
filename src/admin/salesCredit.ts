export const money = (n: number) =>
  n.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  });
export const field =
  'bg-background border-2 border-background-warm rounded-md px-3 py-2 min-w-0 text-sm font-body max-w-full outline-none focus:border-primary';
export const action =
  'inline-flex items-center justify-center gap-1.5 rounded-md border-2 border-transparent bg-background-warm text-dark hover:bg-stone-200 font-button font-semibold text-sm px-3 py-2 whitespace-nowrap disabled:opacity-50'
export const outlineBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-md border-2 border-primary text-primary hover:bg-primary hover:text-white font-button font-semibold text-sm px-3 py-2 whitespace-nowrap disabled:opacity-50';
export const primary =
  'inline-flex items-center justify-center rounded-md border-2 border-primary bg-primary text-white hover:bg-primary-dark shadow-warm font-button font-semibold text-sm px-4 py-2 whitespace-nowrap disabled:opacity-50';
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
