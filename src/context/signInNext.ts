/** sessionStorage key holding where to send a customer after "Continue with Google" returns. */
export const SIGN_IN_NEXT_KEY = 'ulaa-signin-next';

interface Place { pathname: string; search: string; hash: string }

/** The page the visitor is on, to come back to after signing in. */
export const currentPlace = ({ pathname, search, hash }: Place = window.location) => `${pathname}${search}${hash}`;

/** Link to the sign-in page that returns here afterwards. On the sign-in page itself it keeps the
 *  destination already in the address. */
export function signInPath(place: Place): string {
  if (place.pathname === '/sign-in') return currentPlace(place);
  return `/sign-in?next=${encodeURIComponent(currentPlace(place))}`;
}
