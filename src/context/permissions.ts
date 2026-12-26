// Who can do what in the admin panel.
//
// Two kinds of login exist (see supabase/migration/add_sales_role.sql):
//   admin - the owners; everything.
//   sales - the person hired to bring in customers and work enquiries.
//
// This file is the single place that says what a sales login may see and do.
// It only drives the UI (menus, routes, buttons). The database enforces the
// same limits independently, so a button hidden here is also refused there.

export type AdminRole = 'admin' | 'sales';

// Things a sales login is NOT allowed to do. An admin can do all of them.
export type Capability =
  | 'viewPayments'    // see amounts, balances, payment history and the full timeline (sales may)
  | 'recordPayments'  // use the payment popup on enquiries the login handles (sales: own enquiries only, enforced in the database)
  | 'payments'        // record payments, invoices, mark paid, see money collected / pending
  | 'cancelBookings'  // cancel, reactivate, refund, no-show, delete enquiries
  | 'lifecycle'       // check in, undo check-in, complete trip
  | 'bulkEnquiries'   // bulk edit / bulk delete on the enquiries list
  | 'exportEnquiries' // CSV export of the enquiries list
  | 'deleteWaitlist'  // remove people from the waitlist
  | 'manageTrips'     // add / edit / delete trips, finance, albums
  | 'sendEmails';     // booking confirmation emails

const SALES_BLOCKED: ReadonlySet<Capability> = new Set<Capability>([
  'payments',
  'cancelBookings',
  'lifecycle',
  'exportEnquiries',
  'deleteWaitlist',
  'manageTrips',
  'sendEmails',
]);

export function roleCan(role: AdminRole | null | undefined, cap: Capability): boolean {
  if (role === 'admin') return true;
  if (role === 'sales') return !SALES_BLOCKED.has(cap);
  return false;
}

// Sidebar items (by label, see NAV_ITEM_DEFS in AdminLayout) a sales login sees.
export const SALES_NAV_LABELS: ReadonlySet<string> = new Set([
  'Dashboard',
  'Upcoming Trips',
  'Enquiries',
  'Waitlist',
]);

// Admin pages a sales login may open. Anything else under /admin sends them
// back to the dashboard. "/admin/trips" is the read-only trips list for sales
// (the full editor for admins) and "/admin/trips/:id/preview" is the public
// trip page preview.
const SALES_PATHS: readonly RegExp[] = [
  /^\/admin\/referrals\/?$/,
  /^\/admin\/sales-desk\/?$/,
  /^\/admin\/profile\/?$/,
  /^\/admin\/dashboard\/?$/,
  /^\/admin\/trips\/?$/,
  /^\/admin\/trips\/[^/]+\/preview\/?$/,
  /^\/admin\/enquiries\/?$/,
  /^\/admin\/enquiries\/[^/]+\/?$/,
  /^\/admin\/waitlist\/?$/,
];

export function roleCanOpenPath(role: AdminRole | null | undefined, pathname: string): boolean {
  if (role === 'admin') return true;
  if (role === 'sales') return SALES_PATHS.some(re => re.test(pathname));
  return false;
}

// The role of the signed-in login, readable outside React (the API layer uses
// it to avoid fetching columns a sales login has no business receiving, such as
// trip finance). AuthProvider keeps this in step with the session.
let sessionRole: AdminRole | null = null;

export function setSessionRole(role: AdminRole | null): void {
  sessionRole = role;
}

export function getSessionRole(): AdminRole | null {
  return sessionRole;
}
