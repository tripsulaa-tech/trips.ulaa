import { ACCOUNT_NAV_ID, BOTTOM_NAV_ITEMS } from '../constants/bottomNav';

/** Which bottom-bar tab a path belongs to (-1 for pages that are not a tab, such as /games). Mirrors BottomNav. */
export function tabIndexOf(pathname: string): number {
  const on = (to: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`));
  return BOTTOM_NAV_ITEMS.findIndex(({ id, to }) => (id === ACCOUNT_NAV_ID ? on('/sign-in') || on('/me') : on(to)));
}

let lastTab = -1;
let lastPath: string | null = null;

/**
 * Which way a phone page should slide in: 1 = from the right (moved to a tab further right),
 * -1 = from the left, 0 = no slide (not a tab move, or same tab). Pure: it only reads where we were,
 * so calling it twice during one render (StrictMode) gives the same answer. Call commitNavTab once
 * the page has mounted to remember where we are now.
 */
export function navSlideDirection(pathname: string): -1 | 0 | 1 {
  if (typeof window === 'undefined' || !window.matchMedia('(max-width: 1023px)').matches) return 0; // the bottom bar is phone-only
  if (lastPath === null || lastPath === pathname) return 0;
  const to = tabIndexOf(pathname);
  if (lastTab < 0 || to < 0 || to === lastTab) return 0;
  return to > lastTab ? 1 : -1;
}

export function commitNavTab(pathname: string): void {
  lastPath = pathname;
  lastTab = tabIndexOf(pathname);
}

/** The path a bottom-bar tab leads to right now (the Account tab is /me once signed in). */
export function tabPath(index: number, signedIn: boolean): string | null {
  const item = BOTTOM_NAV_ITEMS[index];
  if (!item) return null;
  return item.id === ACCOUNT_NAV_ID ? (signedIn ? '/me' : '/sign-in') : item.to;
}
