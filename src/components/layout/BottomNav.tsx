import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { NavLink, useLocation } from 'react-router-dom';
import { useHideOnScroll } from '../../hooks/useHideOnScroll';
import NavSnow from '../ui/NavSnow';
import NavPlay from '../ui/NavPlay';
import { ACCOUNT_NAV_ID, BOTTOM_NAV_ITEMS } from '../../constants/bottomNav';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { signInPath } from '../../context/signInNext';
import { useAccountUpdates } from '../../hooks/useAccountUpdates';
import { googlePhoto, loadAvatar, useAvatarUrl } from '../../hooks/useAvatar';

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
  // A photo that fails to load falls back to the tab icon.
  const [brokenAvatar, setBrokenAvatar] = useState<string | null>(null);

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
    // Floating pill, inset from the screen edges. Tabs show only their icon (drawn in an amber-to-copper gradient when
    // selected); the selected tab becomes a soft amber-tinted pill, just wide enough for its icon and the word on the right. The outer <nav> is
    // transparent and click-through so the page stays tappable around the pill; it slides fully off-screen on scroll-down.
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
      <div className={`relative mx-auto flex h-[60px] w-full max-w-md items-center rounded-full border border-background-warm bg-white p-1.5 shadow-warm-lg ${hidden ? 'pointer-events-none' : 'pointer-events-auto'}`}>
        <NavSnow tab={indicatorIndex} hidden={hidden} />
        <NavPlay />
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
              className={`relative z-10 flex h-full min-w-0 items-center justify-center gap-1 rounded-full outline-none transition-[flex-grow,background-color,padding,transform] duration-300 ease-out motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-primary active:scale-90 ${isActive ? 'shrink-0 grow-0 basis-auto bg-warning-bg/70 pl-2 pr-3.5' : 'grow basis-0'}`}
            >
              <div className="relative flex h-7 w-9 shrink-0 items-center justify-center">
                {showPhoto ? (
                  <span className={`flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-primary-light/30 ring-1 ring-black/10`}>
                    {avatar && avatar !== brokenAvatar ? (
                      <img src={avatar} alt="" width={32} height={32} referrerPolicy="no-referrer" onError={() => setBrokenAvatar(avatar)} className="h-full w-full object-cover" draggable={false} />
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
                  <span role="status" aria-label={`${updates} new update${updates === 1 ? '' : 's'}`} className="absolute -right-0.5 -top-0.5 z-20 flex h-4 min-w-4 items-center justify-center rounded-md bg-danger-fg px-1 text-xs font-bold leading-none text-white ring-2 ring-white">{updates > 9 ? '9+' : updates}</span>
                )}
              </div>
              {isActive && <span aria-hidden="true" className="min-w-0 truncate text-xs font-semibold leading-tight text-primary">{label}</span>}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
