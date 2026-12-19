import { Calendar, Headphones, Heart, House, ImageSquare, UserCircle, type Icon } from '@phosphor-icons/react';
import { CUSTOMER_LOGIN_ENABLED } from './features';

export interface BottomNavItem {
  /** Stable identifier: used as the React key and framer-motion layoutId anchor. */
  id: string;
  label: string;
  /** Route path, e.g. "/trips". */
  to: string;
  Icon: Icon;
}

// Names, routes and icons below are fixed in code (nothing is fetched from the database):
// to rename a tab or change its icon, edit it here and redeploy. Icons are imported directly,
// so only these few are bundled.
const HOME: BottomNavItem = { id: 'home', label: 'Home', to: '/', Icon: House };
const UPCOMING: BottomNavItem = { id: 'upcoming', label: 'Upcoming', to: '/trips', Icon: Calendar };
const JOURNEY: BottomNavItem = { id: 'journey', label: 'Journey', to: '/completed-trips', Icon: ImageSquare };
const ABOUT: BottomNavItem = { id: 'about', label: 'About', to: '/about', Icon: Heart };
const CONTACT: BottomNavItem = { id: 'contact', label: 'Contact', to: '/contact', Icon: Headphones };
/** Customer sign-in. BottomNav swaps the label and route at run time: "Sign in" -> /sign-in while signed out,
 *  "Account" -> /me once signed in. The values here are the signed-out defaults. */
export const ACCOUNT_NAV_ID = 'account';
const ACCOUNT: BottomNavItem = { id: ACCOUNT_NAV_ID, label: 'Sign in', to: '/sign-in', Icon: UserCircle };

/** The mobile bottom bar (5 tabs, Home in the centre). Also read by the Upcoming / Journey pages for their
 *  "Showing N trips" label. With customer login on, Account takes the last slot and About moves out of the bar
 *  (it stays in the top menu and the footer); with it off the bar is unchanged. */
export const BOTTOM_NAV_ITEMS: BottomNavItem[] = CUSTOMER_LOGIN_ENABLED
  ? [UPCOMING, JOURNEY, HOME, CONTACT, ACCOUNT]
  : [UPCOMING, JOURNEY, HOME, ABOUT, CONTACT];

/** The footer's quick links. */
export const FOOTER_NAV_ITEMS: BottomNavItem[] = [HOME, UPCOMING, JOURNEY, ABOUT, CONTACT];
