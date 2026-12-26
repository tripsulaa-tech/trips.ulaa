import { useEffect, useLayoutEffect, useState, type MouseEvent } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Briefcase, CalendarCheck, ChatCircle, Coins, House, List, UserCircle, type Icon } from '@phosphor-icons/react';
import { useNavBadges, badgeLabel, type NavBadges } from './useNavBadges';
import NavBadge from './NavBadge';
import { useHideOnScroll } from '../hooks/useHideOnScroll';
import { busyHorizontally } from '../hooks/useSwipeBetweenTabs';
import { haptic } from '../components/ui/haptics';

// Phone / tablet floating bottom bar for staff logins, same look as the public site's bar: an
// labelled pill with a sliding highlight, hiding on scroll-down. Sales get Desk, Enquiries,
// Dashboard, Trips and Account (Earnings and Waitlist are inside Account). Admins get Dashboard, Trips,
// Enquiries (centre), Trip Finance and a Menu button that opens the full sidebar drawer.
interface Item { id: string; label: string; short?: string; to?: string; Icon: Icon; badge?: keyof NavBadges | 'menu'; what: string; tone?: 'good' | 'urgent' }

const SALES_ITEMS: Item[] = [
  { id: 'desk', label: 'Desk', to: '/admin/sales-desk', Icon: CalendarCheck, badge: 'desk', what: 'pending' },
  { id: 'enquiries', label: 'Enquiries', to: '/admin/enquiries', Icon: ChatCircle, badge: 'enquiries', what: 'pending' },
  { id: 'dashboard', label: 'Dashboard', to: '/admin/dashboard', Icon: House, what: '' },
  { id: 'trips', label: 'Trips', to: '/admin/trips', Icon: Briefcase, what: '' },
  // Profile screen: earnings, waitlist, password and sign out. Its badge is what is waiting in there.
  { id: 'account', label: 'Account', to: '/admin/profile', Icon: UserCircle, badge: 'menu', what: 'waiting' },
];

const ADMIN_ITEMS: Item[] = [
  { id: 'dashboard', label: 'Dashboard', to: '/admin/dashboard', Icon: House, what: '' },
  { id: 'trips', label: 'Trips', to: '/admin/trips', Icon: Briefcase, what: '' },
  { id: 'enquiries', label: 'Enquiries', to: '/admin/enquiries', Icon: ChatCircle, badge: 'enquiries', what: 'pending' },
  { id: 'finance', label: 'Trip Finance', short: 'Finance', to: '/admin/trip-finance', Icon: Coins, what: '' },
  // Opens the sidebar drawer. Carries what is waiting inside it that is not on the bar: seats to offer on the
  // waitlist, referral claims waiting for a decision, customer change requests and new accounts.
  { id: 'menu', label: 'Menu', Icon: List, badge: 'menu', what: 'waiting' },
];

// Each admin page renders its own copy of this bar, so it is rebuilt on every tab change. Remember
// where the highlight was so the new copy starts there and slides to the new tab (left/right only)
// instead of appearing already in place.
let lastIndicatorIndex: number | null = null;

// Same as the public bar: only the selected tab's icon is filled with an amber-to-copper gradient (defined once in a
// zero-size SVG inside the nav); the other icons stay plain.
const GRADIENT_ID = 'ulaa-staff-nav-icon-gradient';
const ICON_GRADIENT = { fill: `url(#${GRADIENT_ID})` };

export default function SalesBottomNav({ guardNavigate, role = 'sales', onMenu }: {
  guardNavigate?: (e: MouseEvent) => void;
  role?: 'admin' | 'sales';
  onMenu?: () => void;
}) {
  const ITEMS = role === 'admin' ? ADMIN_ITEMS : SALES_ITEMS;
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const hidden = useHideOnScroll(location.pathname);
  const isActive = (to?: string) => !!to && (location.pathname === to || location.pathname.startsWith(to + '/'));
  const activeIndex = ITEMS.findIndex(({ to }) => isActive(to));
  // Live "still waiting" totals: they go down as items are handled and are not cleared by tapping.
  const badges = useNavBadges();

  // Keep the highlight where it was on pages that are not a tab (it just fades out).
  const [indicatorIndex, setIndicatorIndex] = useState(Math.max(activeIndex, 0));
  if (activeIndex >= 0 && activeIndex !== indicatorIndex) setIndicatorIndex(activeIndex);
  const [startIndex] = useState(() => lastIndicatorIndex ?? indicatorIndex);
  useEffect(() => { lastIndicatorIndex = indicatorIndex; }, [indicatorIndex]);

  // The new page slides in from the side of the tab you moved towards.
  useLayoutEffect(() => {
    if (reduceMotion || activeIndex < 0 || startIndex === activeIndex) return;
    document.querySelector('main')?.animate(
      [{ opacity: 0, transform: `translateX(${activeIndex > startIndex ? '' : '-'}16%)` }, { opacity: 1, transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    // Once per page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Phones: flick left or right to move to the neighbouring tab. It clicks that tab, so unsaved-change checks still run.
  useEffect(() => {
    let start: { x: number; y: number; t: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      const el = e.target as HTMLElement;
      // Screen edges are left to the phone's back gesture; the open menu drawer locks body scrolling.
      if (e.touches.length !== 1 || !window.matchMedia('(max-width: 1023px)').matches || t.clientX < 24 || t.clientX > window.innerWidth - 24
        || document.body.style.overflow === 'hidden' || el.closest('table, aside') || busyHorizontally(el)) { start = null; return; }
      start = { x: t.clientX, y: t.clientY, t: Date.now() };
    };
    const onEnd = (e: TouchEvent) => {
      const s = start;
      start = null;
      if (!s || activeIndex < 0 || location.pathname !== ITEMS[activeIndex].to) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < 90 || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - s.t > 600) return;
      const to = ITEMS[activeIndex + (dx < 0 ? 1 : -1)]?.to;
      if (!to) return;
      haptic('select');
      document.querySelector<HTMLAnchorElement>(`nav[data-staff-nav] a[href="${to}"]`)?.click();
    };
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchend', onEnd);
    };
  }, [ITEMS, activeIndex, location.pathname]);

  return (
    <nav
      data-staff-nav
      aria-label={role === 'admin' ? 'Admin mobile navigation' : 'Sales mobile navigation'}
      data-toast-avoid
      aria-hidden={hidden || undefined}
      className={`pointer-events-none fixed bottom-0 inset-x-0 z-40 lg:hidden px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] transition-transform duration-300 ease-out [backface-visibility:hidden] ${hidden ? '[transform:translateY(calc(100%+1rem))]' : '[transform:translateY(0)]'}`}
    >
      <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
        <defs>
          <linearGradient id={GRADIENT_ID} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="256" y2="256">
            <stop offset="0%" stopColor="#EBB265" />
            <stop offset="45%" stopColor="#C8801F" />
            <stop offset="100%" stopColor="#8B4820" />
          </linearGradient>
        </defs>
      </svg>
      <div className={`relative mx-auto flex h-[60px] w-full max-w-md items-center rounded-full border border-background-warm bg-white p-1.5 shadow-warm-lg ${hidden ? 'pointer-events-none' : 'pointer-events-auto'}`}>
        {/* One highlight for the whole bar; it only slides along X, so tab changes glide strictly left/right. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-1.5">
          <motion.div
            initial={{ x: `${startIndex * 100}%`, opacity: activeIndex >= 0 ? 1 : 0 }}
            animate={{ x: `${indicatorIndex * 100}%`, opacity: activeIndex >= 0 ? 1 : 0 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { x: { type: 'spring', stiffness: 260, damping: 30, mass: 0.9 }, opacity: { duration: 0.2 } }
            }
            style={{ width: `${100 / ITEMS.length}%` }}
            className="h-full will-change-transform"
          >
            <span className="block h-full w-full rounded-full bg-warning-bg/70" />
          </motion.div>
        </div>
        {ITEMS.map(({ id, label, short, to, Icon, badge, what, tone }, index) => {
          const active = index === activeIndex;
          const count = (badge === 'menu' ? (badges.waitlist ?? 0) + (badges.referrals ?? 0) + (badges.changes ?? 0) + (badges.accounts ?? 0) : badge ? badges[badge] : 0) ?? 0;
          const cls = 'relative z-10 flex h-full min-w-0 flex-1 flex-col items-center justify-center rounded-full outline-none transition-transform duration-200 focus-visible:ring-2 focus-visible:ring-primary active:scale-90';
          const inner = (
            <>
            <div className="relative flex h-7 w-9 items-center justify-center">
              {active
                ? <Icon size={24} weight="fill" style={ICON_GRADIENT} />
                : <Icon size={24} weight="regular" className="text-dark-muted transition-colors duration-150" />}
              {/* Count badge pinned to the icon's top-right corner; never changes the tab's size. Earnings is money
                  waiting to be paid to you (good news), the others are work waiting (urgent). */}
              <NavBadge count={count} tone={tone ?? 'urgent'} className="absolute -right-1.5 -top-0.5 z-20 ring-1 ring-white" />
            </div>
            <span aria-hidden="true" className={`max-w-full truncate text-xs leading-tight ${active ? 'font-semibold text-primary' : 'font-medium text-dark-muted'}`}>{short ?? label}</span>
            </>
          );
          return to ? (
            <NavLink key={id} to={to} state={id === 'account' ? { from: location.pathname } : undefined} aria-label={badgeLabel(label, count, what)} aria-current={active ? 'page' : undefined} onClick={e => {
              // Tapping Account again goes back to the page it was opened from.
              if (id === 'account' && location.pathname === to) {
                e.preventDefault();
                if ((location.state as { from?: string } | null)?.from) navigate(-1);
                else navigate('/admin/sales-desk');
                return;
              }
              // Tapping the tab you're on scrolls back to the top.
              if (location.pathname === to) { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
              guardNavigate?.(e);
            }} tabIndex={hidden ? -1 : undefined} className={cls}>
              {inner}
            </NavLink>
          ) : (
            <button key={id} type="button" aria-label={badgeLabel(label, count, what)} onClick={onMenu} tabIndex={hidden ? -1 : undefined} className={cls}>
              {inner}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
