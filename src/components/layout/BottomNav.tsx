import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ACCOUNT_NAV_ID, BOTTOM_NAV_ITEMS } from '../../constants/bottomNav';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { useAccountUpdates } from '../../hooks/useAccountUpdates';
import { loadAvatar, useAvatarUrl } from '../../hooks/useAvatar';

/** Scrolling down slides the bar away, scrolling up (or reaching the very top / bottom) brings it back. */
function useHideOnScroll(resetKey: string): boolean {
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
  const hidden = useHideOnScroll(location.pathname);
  const avatar = useAvatarUrl(customer?.id);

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

  return (
    // Instagram-style bar: icons only (filled when selected), the last tab is the customer's profile
    // photo. translateY slides it off-screen on scroll-down; the safe-area inset is padding *inside*
    // the bar so the white background extends under the home-indicator / gesture bar.
    <nav
      aria-label="Primary mobile navigation"
      data-toast-avoid
      aria-hidden={hidden || undefined}
      className={`fixed bottom-0 inset-x-0 z-40 lg:hidden w-full border-t border-background-warm bg-white pb-[env(safe-area-inset-bottom)] transition-transform duration-300 ease-out [backface-visibility:hidden] ${hidden ? 'pointer-events-none [transform:translateY(100%)]' : '[transform:translateY(0)]'}`}
    >
      <div className="mx-auto flex h-14 w-full max-w-md">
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
              className="relative flex flex-1 items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-90 transition-transform"
            >
              <div className="relative flex h-9 w-9 items-center justify-center">
                {showPhoto ? (
                  <span className={`flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-primary-light/30 ${isActive ? 'ring-2 ring-primary ring-offset-2 ring-offset-white' : 'ring-1 ring-background-warm'}`}>
                    {avatar ? (
                      <img src={avatar} alt="" width={28} height={28} className="h-full w-full object-cover" draggable={false} />
                    ) : (
                      <Icon size={26} weight={isActive ? 'fill' : 'regular'} className="text-primary" />
                    )}
                  </span>
                ) : (
                  <Icon size={26} weight={isActive ? 'fill' : 'regular'} className={`transition-colors duration-150 ${isActive ? 'text-primary' : 'text-dark-muted'}`} />
                )}
                {showPhoto && updates > 0 && (
                  <span role="status" aria-label={`${updates} new update${updates === 1 ? '' : 's'}`} className="absolute -right-0.5 -top-0.5 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">{updates > 9 ? '9+' : updates}</span>
                )}
              </div>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
