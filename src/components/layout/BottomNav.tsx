import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ACCOUNT_NAV_ID, BOTTOM_NAV_ITEMS } from '../../constants/bottomNav';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { useAccountUpdates } from '../../hooks/useAccountUpdates';

export default function BottomNav() {
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { user: customer } = useCustomerAuth();
  const { count: updates } = useAccountUpdates();

  // The Account tab reads "Sign in" while signed out and "Account" once signed in.
  const navItems = BOTTOM_NAV_ITEMS.map(item =>
    item.id === ACCOUNT_NAV_ID
      ? { ...item, label: customer ? 'Account' : 'Sign in', to: customer ? '/me' : '/sign-in' }
      : item,
  );

  // Tabs (names, routes, icons) are fixed in constants/bottomNav.ts: no database fetch,
  // no live subscription.

  const isItemActive = (to: string) =>
    to === '/' ? location.pathname === to : location.pathname === to || location.pathname.startsWith(`${to}/`);

  // The Account tab is lit on both the sign-in page and the account page, whichever way it currently points.
  const isTabActive = (id: string, to: string) =>
    id === ACCOUNT_NAV_ID ? isItemActive('/sign-in') || isItemActive('/me') : isItemActive(to);

  // -1 (no tab highlighted) on pages that are not a tab, e.g. /games.
  const activeIndex = navItems.findIndex(({ id, to }) => isTabActive(id, to));

  // Remember the last highlighted tab so that, on a non-tab page, the indicator just fades out
  // where it is instead of sliding somewhere else.
  const [indicatorIndex, setIndicatorIndex] = useState(Math.max(activeIndex, 0));
  if (activeIndex >= 0 && activeIndex !== indicatorIndex) setIndicatorIndex(activeIndex);

  return (
    // A plain <nav>, not a motion element: no transform/entrance animation of its own, so it is
    // pinned to the bottom edge from the first frame and never moves or shakes on route changes.
    // translateZ(0) puts it on its own compositor layer so mobile browsers don't jitter it while
    // the address bar collapses or the page scrolls. Docked flush to the viewport edges; the
    // safe-area inset is padding *inside* the bar so the white background extends under the
    // home-indicator / gesture bar.
    <nav
      aria-label="Primary mobile navigation"
      data-toast-avoid
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden w-full border-t border-background-warm bg-white shadow-[0_-4px_20px_rgba(168,90,42,0.08)] pb-[env(safe-area-inset-bottom)] [transform:translateZ(0)] [backface-visibility:hidden]"
    >
      <div className="relative mx-auto flex h-16 w-full max-w-md">
        {/* One indicator for the whole bar. It is as wide as a single tab and only ever translates
            along X (percent of its own width = one tab step), so switching tabs slides it
            strictly left or right: no vertical drift, no scaling, no overshoot. It is drawn
            before the links so the icons and labels paint on top of it. */}
        <motion.div
          aria-hidden="true"
          initial={false}
          animate={{ x: `${indicatorIndex * 100}%`, opacity: activeIndex >= 0 ? 1 : 0 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : {
                  x: { type: 'tween', duration: 0.3, ease: [0.22, 1, 0.36, 1] },
                  opacity: { duration: 0.15 },
                }
          }
          style={{ width: `${100 / navItems.length}%` }}
          className="pointer-events-none absolute left-0 top-0 flex h-full justify-center pt-1.5"
        >
          <span className="h-9 w-9 rounded-full bg-gradient-to-br from-primary to-primary-light shadow-[0_4px_14px_-2px_rgba(168,90,42,0.55)]" />
        </motion.div>

        {navItems.map(({ id, label, to, Icon }, index) => {
          const isActive = index === activeIndex;

          return (
            <NavLink
              key={id}
              to={to}
              end={to === '/'}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex flex-1 flex-col items-center justify-center gap-1 rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="relative flex h-9 w-9 items-center justify-center">
                <Icon
                  size={20}
                  strokeWidth={isActive ? 2.25 : 1.75}
                  className={`relative z-10 transition-colors duration-200 ${isActive ? 'text-white' : 'text-dark-muted'}`}
                />
                {id === ACCOUNT_NAV_ID && customer && updates > 0 && (
                  <span role="status" aria-label={`${updates} new update${updates === 1 ? '' : 's'}`} className="absolute right-0 top-0 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">{updates > 9 ? '9+' : updates}</span>
                )}
              </div>
              <span
                className={`relative z-10 text-xs leading-none transition-colors duration-200 ${
                  isActive ? 'font-button font-semibold text-primary' : 'font-medium text-dark-muted/80'
                }`}
              >
                {label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
