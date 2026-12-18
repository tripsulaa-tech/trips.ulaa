import type { MouseEvent } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Briefcase, CalendarCheck, ChatCircle, Coins, House, type Icon } from '@phosphor-icons/react';

// Mobile / tablet bottom bar for sales logins only (admins keep the sidebar). Same look as the
// public site's BottomNav: five tabs, with Dashboard in the centre. Waitlist stays in the menu.
const ITEMS: { id: string; label: string; to: string; Icon: Icon }[] = [
  { id: 'desk', label: 'Desk', to: '/admin/sales-desk', Icon: CalendarCheck },
  { id: 'enquiries', label: 'Enquiries', to: '/admin/enquiries', Icon: ChatCircle },
  { id: 'dashboard', label: 'Dashboard', to: '/admin/dashboard', Icon: House },
  { id: 'trips', label: 'Trips', to: '/admin/trips', Icon: Briefcase },
  { id: 'earnings', label: 'Earnings', to: '/admin/referrals', Icon: Coins },
];

export default function SalesBottomNav({ guardNavigate }: { guardNavigate?: (e: MouseEvent) => void }) {
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const isActive = (to: string) => location.pathname === to || location.pathname.startsWith(to + '/');
  const activeIndex = ITEMS.findIndex(({ to }) => isActive(to));

  return (
    <motion.nav
      initial={{ y: 96, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Sales mobile navigation"
      data-toast-avoid
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden w-full border-t border-background-warm bg-white shadow-[0_-4px_20px_rgba(168,90,42,0.08)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="relative mx-auto flex h-16 w-full max-w-md">
        {ITEMS.map(({ id, label, to, Icon }, index) => {
          const active = index === activeIndex;
          return (
            <NavLink
              key={id}
              to={to}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              onClick={guardNavigate}
              className="relative flex flex-1 flex-col items-center justify-center gap-1 rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <motion.div whileTap={{ scale: 0.88 }} className="relative flex h-9 w-9 items-center justify-center">
                {active && (
                  <motion.span
                    layoutId="salesnav-indicator"
                    className="absolute inset-0 rounded-full bg-gradient-to-br from-primary to-primary-light shadow-[0_4px_14px_-2px_rgba(168,90,42,0.55)]"
                    transition={reduceMotion ? { duration: 0 } : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
                <Icon
                  size={20}
                  weight={active ? 'bold' : 'regular'}
                  className={`relative z-10 transition-colors duration-200 ${active ? 'text-white' : 'text-dark-muted'}`}
                />
              </motion.div>
              <span className={`relative z-10 text-xs leading-none transition-colors duration-200 ${active ? 'font-button font-semibold text-primary' : 'font-medium text-dark-muted/80'}`}>
                {label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </motion.nav>
  );
}
