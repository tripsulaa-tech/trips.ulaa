import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { NavLink, useLocation } from 'react-router-dom';
import NavSnow from '../ui/NavSnow';
import NavPlay from '../ui/NavPlay';
import { ACCOUNT_NAV_ID, BOTTOM_NAV_ITEMS } from '../../constants/bottomNav';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { signInPath } from '../../context/signInNext';
import { useAccountUpdates } from '../../hooks/useAccountUpdates';
import { googlePhoto, loadAvatar, useAvatarUrl } from '../../hooks/useAvatar';

/** Scrolling down slides the bar away, scrolling up (or reaching the very top / bottom) brings it back. */
export function useHideOnScroll(resetKey: string): boolean {
  const [hidden, setHidden] = useState(false);

  // A new page always starts with the bar showing.
  useEffect(() => { setHidden(false); }, [resetKey]);

  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      // A restored scroll position is a jump, not the user scrolling.
      if (document.documentElement.dataset.restoring) { last = y; return; }
      const delta = y - last;
      if (y <= 8 || y >= max - 8) setHidden(false); // top, or bottom of the page (also covers rubber-banding)
      else if (delta > 6) setHidden(true);
      else if (delta < -6) setHidden(false);
      if (Math.abs(delta) > 6 || y <= 8) last = y;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);

  // Lets the floating buttons (WhatsApp, back to top) drop down into the freed space.
  useEffect(() => {
    document.body.classList.toggle('nav-hidden', hidden);
    return () => document.body.classList.remove('nav-hidden');
  }, [hidden]);

  return hidden;
}

// Only the selected tab's icon is filled with an amber-to-copper gradient (the bar and the other icons stay plain). The gradient is defined once in a
// zero-size SVG inside the nav and every icon points its fill at it.
const GRADIENT_ID = 'ulaa-nav-icon-gradient';
const ICON_GRADIENT = { fill: `url(#${GRADIENT_ID})` };

export default function BottomNav() {
  const location = useLocation();
  const { user: customer } = useCustomerAuth();
  const { count: updates } = useAccountUpdates();
  const reduceMotion = useReducedMotion();
  const hidden = useHideOnScroll(location.pathname);
  const avatar = useAvatarUrl(customer?.id) ?? googlePhoto(customer);

  useEffect(() => { if (customer?.id) loadAvatar(customer.id); }, [customer?.id]);

  // The Account tab points at the sign-in page while signed out and at the account once signed in.
  const navItems = BOTTOM_NAV_ITEMS.map(item =>
    item.id === ACCOUNT_NAV_ID
      ? { ...item, label: customer ? 'Account' : 'Sign in', to: customer ? '/me' : signInPath(location) }
      : item,
  );

  const isItemActive = (to: string) =>
    to === '/' ? location.pathname === to : location.pathname === to || location.pathname.startsWith(`${to}/`);

  // The Account tab is lit on both the sign-in page and the account page, whichever way it currently points.
  const isTabActive = (id: string, to: string) =>
    id === ACCOUNT_NAV_ID ? isItemActive('/sign-in') || isItemActive('/me') : isItemActive(to);

  // -1 on pages that are not a tab (e.g. /games).
  const activeIndex = navItems.findIndex(({ id, to }) => isTabActive(id, to));
  // Keep the last lit tab so, on a non-tab page, the highlight fades out in place instead of sliding away.
  const [indicatorIndex, setIndicatorIndex] = useState(Math.max(activeIndex, 0));
  if (activeIndex >= 0 && activeIndex !== indicatorIndex) setIndicatorIndex(activeIndex);

  return (
    // Floating Instagram-style pill: inset from the screen edges and lifted off the bottom, each with its label (drawn in an
    // amber-to-copper gradient), the selected tab sits in a soft amber-tinted pill. The outer <nav> is transparent and click-through so the
    // page stays tappable around the pill; it slides fully off-screen on scroll-down.
    <nav
      aria-label="Primary mobile navigation"
      data-toast-avoid
      aria-hidden={hidden || undefined}
      className={`pointer-events-none fixed bottom-0 inset-x-0 z-40 lg:hidden px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] transition-transform duration-300 ease-out [backface-visibility:hidden] ${hidden ? '[transform:translateY(calc(100%+2.5rem))]' : '[transform:translateY(0)]'}`}
    >
      <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
        <defs>
          <linearGradient id={GRADIENT_ID} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="256" y2="256">
            <stop offset="0%" style={{ stopColor: 'var(--x-nav1, #EBB265)' }} />
            <stop offset="45%" style={{ stopColor: 'var(--x-nav2, #C8801F)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--x-nav3, #8B4820)' }} />
          </linearGradient>
        </defs>
      </svg>
      <div className={`relative mx-auto flex h-[60px] w-full max-w-md items-center rounded-full border border-background-warm bg-white p-1.5 shadow-[0_8px_30px_rgba(61,32,16,0.18)] ${hidden ? 'pointer-events-none' : 'pointer-events-auto'}`}>
        <NavSnow tab={indicatorIndex} hidden={hidden} />
        <NavPlay />
        {/* One highlight for the whole bar. It only ever slides along X (one tab width per step), so moving
            to a tab on the right glides right and to the left glides left, with a soft spring and no overshoot
            sideways jitter. Drawn first so the icons paint on top. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-1.5">
        <motion.div
          initial={false}
          animate={{ x: `${indicatorIndex * 100}%`, opacity: activeIndex >= 0 ? 1 : 0 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { x: { type: 'spring', stiffness: 260, damping: 30, mass: 0.9 }, opacity: { duration: 0.2 } }
          }
          style={{ width: `${100 / navItems.length}%` }}
          className="h-full will-change-transform"
        >
          <span className="block h-full w-full rounded-full bg-warning-bg/70" />
        </motion.div>
        </div>

        {navItems.map(({ id, label, to, Icon }) => {
          const isActive = isTabActive(id, to);
          const isAccount = id === ACCOUNT_NAV_ID;
          const showPhoto = isAccount && !!customer;

          return (
            <NavLink
              key={id}
              to={to}
              end={to === '/'}
              onClick={e => {
                // Like a native tab bar: tapping the tab you're on scrolls back to the top.
                if (location.pathname !== to) return;
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
              }}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              tabIndex={hidden ? -1 : undefined}
              className="relative z-10 flex h-full min-w-0 flex-1 flex-col items-center justify-center rounded-full outline-none transition-transform duration-200 focus-visible:ring-2 focus-visible:ring-primary active:scale-90"
            >
              <div className="relative flex h-7 w-9 items-center justify-center">
                {showPhoto ? (
                  <span className={`flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-primary-light/30 ring-1 ring-black/10`}>
                    {avatar ? (
                      <img src={avatar} alt="" width={32} height={32} className="h-full w-full object-cover" draggable={false} />
                    ) : (
                      <Icon size={24} weight={isActive ? 'fill' : 'regular'} style={isActive ? ICON_GRADIENT : undefined} className={isActive ? undefined : 'text-dark-muted'} />
                    )}
                  </span>
                ) : (
                  isActive
                    ? <Icon size={24} weight="fill" style={ICON_GRADIENT} />
                    : <Icon size={24} weight="regular" className="text-dark-muted transition-colors duration-150" />
                )}
                {showPhoto && updates > 0 && (
                  <span role="status" aria-label={`${updates} new update${updates === 1 ? '' : 's'}`} className="absolute -right-0.5 -top-0.5 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">{updates > 9 ? '9+' : updates}</span>
                )}
              </div>
              <span aria-hidden="true" className={`max-w-full truncate text-[11px] leading-tight ${isActive ? 'font-semibold text-primary' : 'font-medium text-dark-muted'}`}>{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
