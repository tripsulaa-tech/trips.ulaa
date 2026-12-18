import { useEffect, useState, type MouseEvent } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Briefcase, CalendarCheck, ChatCircle, Coins, House, type Icon } from '@phosphor-icons/react';
import { useNavBadges, badgeLabel } from './useNavBadges';
import NavBadge from './NavBadge';

// Mobile / tablet bottom bar for sales logins only (admins keep the sidebar). Same look as the
// public site's BottomNav: five tabs, with Dashboard in the centre. Waitlist stays in the menu.
const ITEMS: { id: string; label: string; to: string; Icon: Icon }[] = [
  { id: 'desk', label: 'Desk', to: '/admin/sales-desk', Icon: CalendarCheck },
  { id: 'enquiries', label: 'Enquiries', to: '/admin/enquiries', Icon: ChatCircle },
  { id: 'dashboard', label: 'Dashboard', to: '/admin/dashboard', Icon: House },
  { id: 'trips', label: 'Trips', to: '/admin/trips', Icon: Briefcase },
  { id: 'earnings', label: 'Earnings', to: '/admin/referrals', Icon: Coins },
];

// Each admin page renders its own copy of this bar, so it is rebuilt on every tab change. Remember
// where the highlight was so the new copy starts there and slides to the new tab (left/right only)
// instead of appearing already in place.
let lastIndicatorIndex: number | null = null;

export default function SalesBottomNav({ guardNavigate }: { guardNavigate?: (e: MouseEvent) => void }) {
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const isActive = (to: string) => location.pathname === to || location.pathname.startsWith(to + '/');
  const activeIndex = ITEMS.findIndex(({ to }) => isActive(to));
  // Desk, Enquiries and Earnings carry a count; Dashboard and Trips have nothing to count.
  // It is the live remaining total, so it goes down as items are handled and is not cleared by tapping.
  const badges = useNavBadges();

  // Keep the indicator where it was on pages that are not a tab (it just fades out).
  const [indicatorIndex, setIndicatorIndex] = useState(Math.max(activeIndex, 0));
  if (activeIndex >= 0 && activeIndex !== indicatorIndex) setIndicatorIndex(activeIndex);
  const [startIndex] = useState(() => lastIndicatorIndex ?? indicatorIndex);
  useEffect(() => { lastIndicatorIndex = indicatorIndex; }, [indicatorIndex]);

  return (
    // Plain <nav> with no transform animation of its own, on its own compositor layer, so it
    // stays pinned to the bottom edge and never moves or shakes.
    <nav
      aria-label="Sales mobile navigation"
      data-toast-avoid
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden w-full border-t border-background-warm bg-white shadow-[0_-4px_20px_rgba(168,90,42,0.08)] pb-[env(safe-area-inset-bottom)] [transform:translateZ(0)] [backface-visibility:hidden]"
    >
      <div className="relative mx-auto flex h-16 w-full max-w-md">
        {/* Single indicator that only translates along X, so tab changes slide strictly left/right. */}
        <motion.div
          aria-hidden="true"
          initial={{ x: `${startIndex * 100}%`, opacity: activeIndex >= 0 ? 1 : 0 }}
          animate={{ x: `${indicatorIndex * 100}%`, opacity: activeIndex >= 0 ? 1 : 0 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : {
                  x: { type: 'tween', duration: 0.3, ease: [0.22, 1, 0.36, 1] },
                  opacity: { duration: 0.15 },
                }
          }
          style={{ width: `${100 / ITEMS.length}%` }}
          className="pointer-events-none absolute left-0 top-0 flex h-full justify-center pt-1.5"
        >
          <span className="h-9 w-9 rounded-full bg-gradient-to-br from-primary to-primary-light shadow-[0_4px_14px_-2px_rgba(168,90,42,0.55)]" />
        </motion.div>
        {ITEMS.map(({ id, label, to, Icon }, index) => {
          const active = index === activeIndex;
          const count = (id === 'desk' ? badges.desk : id === 'enquiries' ? badges.enquiries : id === 'earnings' ? badges.referrals : 0) ?? 0;
          const what = id === 'earnings' ? 'ready to be paid' : 'pending';
          return (
            <NavLink
              key={id}
              to={to}
              aria-label={badgeLabel(label, count, what)}
              aria-current={active ? 'page' : undefined}
              onClick={guardNavigate}
              className="relative flex flex-1 flex-col items-center justify-center gap-1 rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="relative flex h-9 w-9 items-center justify-center">
                <Icon
                  size={20}
                  weight={active ? 'bold' : 'regular'}
                  className={`relative z-10 transition-colors duration-200 ${active ? 'text-white' : 'text-dark-muted'}`}
                />
                {/* Count badge: pinned to the icon's top-right corner, never changes the tab's size, so
                    the bar and the sliding indicator stay exactly where they are. Earnings is money
                    waiting to be paid to you (good news), the others are work waiting (urgent). */}
                <NavBadge count={count} tone={id === 'earnings' ? 'good' : 'urgent'} className="absolute -right-1.5 -top-0.5 z-20 ring-2 ring-white" />
              </div>
              <span className={`relative z-10 text-xs leading-none transition-colors duration-200 ${active ? 'font-button font-semibold text-primary' : 'font-medium text-dark-muted/80'}`}>
                {label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
