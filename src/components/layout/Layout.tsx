import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import Navbar from './Navbar';
import Footer from './Footer';
import FloatingWhatsApp from './FloatingWhatsApp';
import ScrollToTopButton from './ScrollToTopButton';
import { ArrowDown, CircleNotch } from '@phosphor-icons/react';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { commitNavTab, navSlideDirection } from '../../utils/navDirection';
import { useSwipeBetweenTabs } from '../../hooks/useSwipeBetweenTabs';
import { FestiveLights } from '../ui/Christmas';

interface LayoutProps {
  children: ReactNode;
  /** Hides the footer on phones (the account page is app-like). Desktop keeps it. */
  hideFooterOnMobile?: boolean;
  /** Keeps the header deep brown with the light logo at every scroll position (e.g. the account page). */
  darkHeader?: boolean;
  /** Hides the Ulaa header (logo bar) on phones; desktop keeps it. Used by the account page, which has its own app-style top. */
  hideHeaderOnMobile?: boolean;
}

export default function Layout({ children, darkHeader = false, hideFooterOnMobile = false, hideHeaderOnMobile = false }: LayoutProps) {
  const reduceMotion = useReducedMotion();
  // On a phone, moving between bottom-bar tabs slides the new page in from the side you moved towards
  // (right tab = from the right). Read once, when this page mounts.
  const { pathname } = useLocation();
  const [slide] = useState(() => navSlideDirection(pathname));
  useEffect(() => { commitNavTab(pathname); }, [pathname]);
  const sliding = slide !== 0 && !reduceMotion;
  useSwipeBetweenTabs();
  // Installed app: pull down on a main tab to reload it. (The reload replaces the page, so the promise never settles.)
  const { pull, refreshing } = usePullToRefresh(
    () => { window.location.reload(); return new Promise<void>(() => {}); },
    ['/', '/trips', '/completed-trips'].includes(pathname),
  );

  return (
    <div
      className="min-h-screen flex flex-col view-only-images"
      // Right-click "Save image as / Copy image / Search with Google Lens"
      // all come from the browser's own image context menu — blocking it
      // here (it bubbles up from any <img>) covers every image on the
      // public site in one place instead of touching every page/component
      // that renders one. Paired with the .view-only-images CSS in
      // globals.css, which stops drag-out saving and the mobile long-press
      // callout menu too.
      onContextMenu={e => {
        if ((e.target as HTMLElement).closest('img')) e.preventDefault();
      }}
    >
      {/* Visually hidden until focused (first Tab press on any page) — lets
          keyboard users jump straight past the navbar's ~6 links instead of
          tabbing through them on every single page. Targets the same
          #main-content landmark that AppRouter's ScrollToTop moves focus to
          on route changes, so both paths land in the same place. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-primary focus:text-white focus:font-button focus:font-semibold focus:text-sm focus:px-4 focus:py-2.5 focus:rounded-md focus:shadow-warm-lg"
      >
        Skip to content
      </a>
      <div className={hideHeaderOnMobile ? 'hidden lg:block' : undefined}><Navbar forceDark={darkHeader} /></div>
      {/* Every public page is wrapped in this Layout, and React swaps one
          page's Layout instance for another's on navigation (mount, not
          update) — so this entrance animation plays automatically on every
          route change, tab switch included, without any router-level
          AnimatePresence wiring. A soft fade + gentle rise, eased out
          (decelerating, no bounce) reads as a deliberate glide rather than
          a jarring cut or jump. By the time this plays, the page's scroll
          position has already been set correctly and instantly (see
          routes/AppRouter.tsx's ScrollToTop and
          hooks/useScrollRestoration.ts) — so this fade is the only motion
          the user actually sees; nothing visibly scrolls or snaps under it.

          id="main-content" + tabIndex={-1}: the skip link above and
          AppRouter's ScrollToTop (on every client-side route change) both
          focus this element directly — it's never in the normal Tab order
          itself, only a valid `.focus()` target — so a keyboard/
          screen-reader user always lands right at the new page's content,
          not still sitting on the link/button that triggered the
          navigation. outline-none because that focus is programmatic, not
          the result of the user tabbing onto an interactive element, so
          the browser's default focus ring would just be a stray box around
          the whole page. */}
      <motion.main
        id="main-content"
        tabIndex={-1}
        className={`flex-1 outline-none ${sliding ? 'overflow-x-clip' : ''}`}
        initial={sliding ? { opacity: 0, x: slide > 0 ? '22%' : '-22%' } : { opacity: 0, y: reduceMotion ? 0 : 10 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={sliding ? { duration: 0.32, ease: [0.22, 1, 0.36, 1] } : { duration: reduceMotion ? 0.15 : 0.4, ease: [0.16, 1, 0.3, 1] }}
      >
        {children}
      </motion.main>
      <div className={hideFooterOnMobile ? 'hidden lg:block' : undefined}><FestiveLights /><Footer /></div>
      {(pull > 0 || refreshing) && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center" style={{ transform: `translateY(${pull * 0.6}px)` }} role="status" aria-label={refreshing ? 'Refreshing' : 'Pull to refresh'}>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-primary shadow-warm-lg">
            {refreshing
              ? <CircleNotch size={20} weight="bold" className="animate-spin" aria-hidden="true" />
              : <ArrowDown size={18} weight="bold" className={pull >= 70 ? 'rotate-180' : ''} aria-hidden="true" />}
          </span>
        </div>
      )}
      {/* Keeps the last content clear of the fixed bottom bar on phones. */}
      <div className={`h-[calc(7rem+var(--sticky-bar-lift,0px))] lg:hidden ${hideFooterOnMobile ? 'bg-background' : 'bg-footer'}`} aria-hidden="true" />
      <FloatingWhatsApp />
      {/* Phones use a second tap on the current bottom tab instead. */}
      <div className="hidden lg:contents"><ScrollToTopButton /></div>
    </div>
  );
}