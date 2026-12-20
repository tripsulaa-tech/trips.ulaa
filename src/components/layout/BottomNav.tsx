import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { NavLink, useLocation } from 'react-router-dom';
import { ACCOUNT_NAV_ID, BOTTOM_NAV_ITEMS } from '../../constants/bottomNav';
import { useCustomerAuth } from '../../context/useCustomerAuth';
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
      ? { ...item, label: customer ? 'Account' : 'Sign in', to: customer ? '/me' : '/sign-in' }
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
    // Floating Instagram-style pill in a rich amber-to-gold gradient with a soft light edge on top: inset from the
    // screen edges and lifted off the bottom, icons only, the selected tab sits in a white pill. The outer <nav> is transparent and click-through so the
    // page stays tappable around the pill; it slides fully off-screen on scroll-down.
    <nav
      aria-label="Primary mobile navigation"
      data-toast-avoid
      aria-hidden={hidden || undefined}
      className={`pointer-events-none fixed bottom-0 inset-x-0 z-40 lg:hidden px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] transition-transform duration-300 ease-out [backface-visibility:hidden] ${hidden ? '[transform:translateY(calc(100%+1rem))]' : '[transform:translateY(0)]'}`}
    >
      <div className={`relative mx-auto flex h-16 w-full max-w-md items-center rounded-full border border-gold-300/70 bg-[linear-gradient(135deg,#F0CE7A_0%,#EBB265_32%,#D98A3A_68%,#B87531_100%)] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),inset_0_-1px_0_rgba(107,55,24,0.25),0_10px_30px_rgba(107,55,24,0.35)] ${hidden ? 'pointer-events-none' : 'pointer-events-auto'}`}>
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
          <span className="block h-full w-full rounded-full bg-white/90 shadow-[0_2px_8px_rgba(107,55,24,0.25)]" />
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
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              tabIndex={hidden ? -1 : undefined}
              className="relative z-10 flex h-full flex-1 items-center justify-center rounded-full outline-none transition-transform duration-200 focus-visible:ring-2 focus-visible:ring-primary active:scale-90"
            >
              <div className="relative flex h-9 w-9 items-center justify-center">
                {showPhoto ? (
                  <span className={`flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-white/40 ring-1 ring-white/60`}>
                    {avatar ? (
                      <img src={avatar} alt="" width={32} height={32} className="h-full w-full object-cover" draggable={false} />
                    ) : (
                      <Icon size={26} weight={isActive ? 'fill' : 'regular'} className="text-primary-dark" />
                    )}
                  </span>
                ) : (
                  <Icon size={26} weight={isActive ? 'fill' : 'regular'} className={`transition-colors duration-150 ${isActive ? 'text-primary-dark' : 'text-amber-900/80'}`} />
                )}
                {showPhoto && updates > 0 && (
                  <span role="status" aria-label={`${updates} new update${updates === 1 ? '' : 's'}`} className="absolute -right-0.5 -top-0.5 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-amber-200">{updates > 9 ? '9+' : updates}</span>
                )}
              </div>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
