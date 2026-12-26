import { useEffect, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { signInPath } from '../../context/signInNext';
import { motion, AnimatePresence, useDragControls } from 'framer-motion';
import {
  List as Menu,
  X,
} from '@phosphor-icons/react';
import Button from '../ui/Button';
import { useAuth } from '../../context/useAuth';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { useAccountUpdates } from '../../hooks/useAccountUpdates';
import { CUSTOMER_LOGIN_ENABLED } from '../../constants/features';
import { HEADER_LOGO_SRC } from '../../constants/site';
import { useChristmas } from '../../hooks/useChristmas';

const navLinks = [
  { label: 'Home', to: '/' },
  { label: 'Upcoming Trips', to: '/trips' },
  { label: 'Completed Trips', to: '/completed-trips' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

// Beige/cream version of the logo for sitting on photos and dark sections. The
// regular (dark) logo is HEADER_LOGO_SRC; both are plain files in /public.
const LIGHT_LOGO = '/ULAA-logo-Header-Biege.png';

// Any section can opt in to a light-on-dark header while it is behind the
// navbar by carrying data-header-theme="dark" (hero photos, dark bands,
// footer). Everything else is treated as light. Checked at the navbar's
// vertical middle, so the header flips exactly as a section passes under it.
const HEADER_PROBE_Y = 40;


// The header drops in once, when the app first opens. Every page has its own Layout (and so its own
// Navbar), so without this it would drop in again on every tab switch.
let headerIntroPlayed = false;

function useHeaderTheme(routeKey: string) {
  const [dark, setDark] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      // Small buffers (hysteresis): the state only flips back after moving a
      // few pixels past the point where it flipped, so it can't toggle
      // rapidly back and forth while scrolling slowly near a threshold.
      const y = window.scrollY;
      setScrolled(prev => (prev ? y > 2 : y > 16));
      const sections = document.querySelectorAll<HTMLElement>('[data-header-theme="dark"]');
      const isOver = (probe: number) => {
        let over = false;
        sections.forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.top <= probe && r.bottom > probe) over = true;
        });
        return over;
      };
      setDark(prev => isOver(prev ? HEADER_PROBE_Y + 8 : HEADER_PROBE_Y - 8));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    // Lazy-loaded sections mount after the first paint and change the page
    // height — re-measure when that happens, and once more shortly after
    // each route change.
    const settle = window.setTimeout(schedule, 150);
    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.clearTimeout(settle);
      if (frame) cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [routeKey]);

  return { dark, scrolled };
}

/** Sits on the logo's "U" while the Christmas theme is on. */
function SantaHat() {
  return (
    <svg viewBox="0 0 40 32" aria-hidden="true" className="pointer-events-none absolute left-[6%] top-[4%] w-[25%] -rotate-12">
      <path d="M8 25C10 12 18 3 27 4c6 1 9 6 9 13-3-4-6-5-8-4 2 3 3 7 3 12Z" fill="#c4182c" />
      <rect x="5" y="22" width="29" height="7" rx="3.5" fill="#fff" />
      <circle cx="36" cy="18" r="3.8" fill="#fff" />
    </svg>
  );
}

export default function Navbar({ forceDark = false }: { forceDark?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { user: customer } = useCustomerAuth();
  const { count: updates } = useAccountUpdates();
  const { dark: overDark, scrolled } = useHeaderTheme(location.key);
  // The open mobile menu is a solid white panel, so the bar above it must
  // read as light no matter what is behind it.
  const christmas = useChristmas();
  // Christmas: a solid pine bar with the light logo on every page, at any scroll position.
  const dark = overDark || forceDark || christmas; // the side menu covers the page, so the bar keeps its own look

  // Close the mobile menu whenever the route changes. Adjusted during render
  // (rather than in an effect) to avoid an extra cascading render.
  const [prevLocationKey, setPrevLocationKey] = useState(location.key);
  if (location.key !== prevLocationKey) {
    setPrevLocationKey(location.key);
    if (isOpen) setIsOpen(false);
  }

  const sheetDrag = useDragControls();

  useEffect(() => { headerIntroPlayed = true; }, []);

  // While the side menu is open: the page behind it does not scroll, and Escape closes it.
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [isOpen]);

  const handleLogoClick = (e: MouseEvent) => {
    // Admin-only: toggle logo between the public home page and the admin dashboard.
    if (!user) return;
    e.preventDefault();
    if (location.pathname === '/') {
      navigate('/admin');
    } else {
      navigate('/');
    }
  };

  return (
    <motion.header
      initial={headerIntroPlayed ? false : { y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className="fixed top-0 left-0 right-0 z-40 px-4 sm:px-6 lg:px-8 transition-colors duration-300"
    >
      {/* Seamless backing for the header once the page is scrolled: no size
          change, no shadow-card or border, so the switch is not noticeable. Over
          light pages it is the exact page beige (same as the un-scrolled
          header); over dark sections it is deep brown. Hidden at the very
          top and while the mobile menu panel is open. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transform-gpu transition-opacity duration-200 ${
          !scrolled && !forceDark && !christmas ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {/* Two solid layers that crossfade by opacity only (no blur and no
            colour transition), so flipping light/dark never flashes a muddy
            in-between shade or re-renders a backdrop filter. */}
        <div
          className={`absolute inset-0 bg-background transition-opacity duration-300 ${
            dark ? 'opacity-0' : 'opacity-100'
          }`}
        />
        <div
          className={`absolute inset-0 ${forceDark || christmas ? 'bg-footer' : 'bg-dark/95'} transition-opacity duration-300 ${
            dark ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
      <nav className="relative max-w-[84rem] mx-auto">
        <div className="flex items-center justify-between h-16 lg:h-20 py-2">
          <Link to="/" onClick={handleLogoClick} className="flex items-center gap-3 group">
            {/* Both logos sit in the same grid cell with identical sizing, so
                they overlap pixel-for-pixel and only the colours crossfade
                (display:block also removes the inline-image baseline gap that
                nudged the second logo's position). */}
            <span className="relative grid transition-transform duration-300 group-hover:scale-105">
              <img
                src={HEADER_LOGO_SRC}
                alt="Ulaa Logo"
                className={`col-start-1 row-start-1 block h-12 lg:h-16 w-auto transition-opacity duration-300 ${
                  dark ? 'opacity-0' : 'opacity-100'
                }`}
              />
              <img
                src={LIGHT_LOGO}
                alt=""
                aria-hidden="true"
                className={`col-start-1 row-start-1 block h-12 lg:h-16 w-auto transition-opacity duration-300 ${
                  dark ? 'opacity-100' : 'opacity-0'
                }`}
              />
              {christmas && <SantaHat />}
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-8">
            {navLinks.map(({ label, to }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) => `
                  relative font-body text-sm lg:text-base xl:text-lg font-medium transition-colors duration-200
                  ${
                    dark
                      ? isActive
                        ? 'text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.35)]'
                        : 'text-white/90 hover:text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.35)]'
                      : isActive
                        ? 'text-primary'
                        : 'text-dark hover:text-primary'
                  }
                  after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-0.5
                  ${dark ? 'after:bg-secondary' : 'after:bg-primary'} after:transition-all after:duration-200
                  hover:after:w-full
                  ${isActive ? 'after:w-full' : ''}
                `}
              >
                {label}
              </NavLink>
            ))}
          </div>

          <div className="hidden lg:flex items-center gap-4">
            {CUSTOMER_LOGIN_ENABLED && (
              <Link to={customer ? '/me' : signInPath(location)} className={`text-sm lg:text-base xl:text-lg font-button font-semibold transition-colors ${dark ? 'text-white/90 hover:text-white' : 'text-dark hover:text-primary'}`}>
                {customer ? 'My account' : 'Sign in'}
                {customer && updates > 0 && <span aria-label={`${updates} new update${updates === 1 ? '' : 's'}`} className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-danger-fg px-1 text-xs font-bold leading-none text-white">{updates > 9 ? '9+' : updates}</span>}
              </Link>
            )}
            <Link to="/trips">
              <Button variant="primary" size="sm" className="lg:text-base xl:text-lg">
                Book Now
              </Button>
            </Link>
          </div>

          <button
            onClick={() => setIsOpen(!isOpen)}
            className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:hidden p-2.5 rounded-full transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center ${
              dark ? 'text-white hover:bg-white/10' : 'text-dark hover:bg-background'
            }`}
            aria-label={isOpen ? 'Close menu' : 'Open menu'}
          >
            {isOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </nav>

      {/* Phone menu: a bottom sheet that slides up over a fading backdrop.
          Portalled to <body> because the header is animated with a transform, which would trap a fixed panel inside it.
          Swipe its top down, tap outside, press Escape or tap the X to close. */}
      {createPortal(
        <AnimatePresence>
          {isOpen && (
            <div className="lg:hidden fixed inset-0 z-(--z-menu)" role="dialog" aria-modal="true" aria-label="Menu">
              <motion.div
                className="absolute inset-0 bg-black/45"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                onClick={() => setIsOpen(false)}
              />
              <motion.div
                className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] max-w-md flex-col rounded-t-3xl bg-white shadow-warm-lg"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
                drag="y"
                dragControls={sheetDrag}
                dragListener={false}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.5 }}
                onDragEnd={(_, info) => { if (info.offset.y > 90 || info.velocity.y > 500) setIsOpen(false); }}
              >
                <div aria-hidden="true" className="shrink-0 touch-none pt-2" onPointerDown={e => sheetDrag.start(e)}>
                  <div className="mx-auto h-1.5 w-10 rounded-full bg-dark-muted/25" />
                </div>
                <div className="flex shrink-0 touch-none items-center justify-between border-b border-background-warm px-5 py-2" onPointerDown={e => sheetDrag.start(e)}>
                  <span className="font-display text-lg font-bold text-dark">Menu</span>
                  <button type="button" onClick={() => setIsOpen(false)} aria-label="Close menu" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-dark hover:bg-background outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                    <X size={24} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
            <div className="px-4 pb-8 pt-2 space-y-1">
                  {navLinks.map(({ label, to }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={to === '/'}
                      className={({ isActive }) => `
                        block px-4 py-3.5 min-h-[44px] flex items-center rounded-lg font-body font-medium text-base transition-colors
                        ${isActive ? 'text-primary bg-background-warm' : 'text-dark hover:bg-background-warm hover:text-primary'}
                      `}
                    >
                      {label}
                    </NavLink>
                  ))}
                  {CUSTOMER_LOGIN_ENABLED && (
                    <NavLink
                      to={customer ? '/me' : signInPath(location)}
                      className={({ isActive }) => `
                        block px-4 py-3.5 min-h-[44px] flex items-center rounded-lg font-body font-medium text-base transition-colors
                        ${isActive ? 'text-primary bg-background-warm' : 'text-dark hover:bg-background-warm hover:text-primary'}
                      `}
                    >
                      {customer ? 'My account' : 'Sign in'}
                      {customer && updates > 0 && <span aria-label={`${updates} new update${updates === 1 ? '' : 's'}`} className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-danger-fg px-1 text-xs font-bold leading-none text-white">{updates > 9 ? '9+' : updates}</span>}
                    </NavLink>
                  )}
                  <div className="pt-2">
                    <Link to="/trips" className="block">
                      <Button variant="primary" size="md" fullWidth>
                        Book Now
                      </Button>
                    </Link>
                  </div>
                </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </motion.header>
  );
}
