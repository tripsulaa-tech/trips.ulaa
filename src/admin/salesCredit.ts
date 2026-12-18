export const money = (n: number) =>
  n.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  });
export const field =
  'bg-white border border-stone-300 rounded-md px-3 py-2 min-w-0 text-sm max-w-full';
export const action =
  'inline-flex items-center justify-center gap-2 rounded-md bg-background-warm text-dark hover:bg-stone-200 font-medium text-sm px-3 py-2 disabled:opacity-50';
export const primary =
  'inline-flex items-center justify-center rounded-md bg-primary text-white font-medium text-sm px-4 py-2 hover:brightness-95 disabled:opacity-50';
export const card =
  'bg-white text-dark shadow-card rounded-xl p-4 sm:p-5 space-y-3 text-sm';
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
