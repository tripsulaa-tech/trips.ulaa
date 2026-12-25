import { useEffect, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { SignOut as LogOut, Sparkle, Heart, type Icon } from '@phosphor-icons/react';
import { useAuth } from '../context/useAuth';
import { useConfirm } from '../components/ui/useConfirm';
import ScrollToTopButton from '../components/layout/ScrollToTopButton';
import { useHideOnScroll } from '../components/layout/BottomNav';
import { busyHorizontally } from '../hooks/useSwipeBetweenTabs';
import { haptic } from '../components/ui/haptics';
import { useTabScrollMemory } from './useTabScrollMemory';
import { sweepAbandonedDraftUploads, discardAllDrafts, hasAnyDraft } from '../hooks/useSessionDraft';

/** The round Jini photo mark used in the header and on the sign-in screen. The ?v= on the file
 *  is a cache-buster: bump it whenever public/icons/justjini/logo.jpg is replaced. The gradient
 *  from .jini-logo-mark shows behind the photo while it loads. */
export function JiniLogoMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`${className} jini-logo-mark rounded-full overflow-hidden shrink-0 select-none`}
    >
      <img src="/icons/justjini/logo.jpg?v=2" alt="" width={320} height={320} draggable={false} className="h-full w-full object-cover" />
    </div>
  );
}

/** The Just Jini loader: one fine ring with a fading tail. */
export function JiniLoader({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <div role="status" className={`jini-loader ${className}`}>
      <span className="sr-only">Loading</span>
    </div>
  );
}

export interface JiniTabDef {
  id: string;
  label: string;
  icon: Icon;
  /** Heading and one-line description shown in the welcome banner while this tab is open. */
  heading: string;
  blurb: string;
}

interface JustJiniLayoutProps {
  children: ReactNode;
  tabs: JiniTabDef[];
  active: string;
  onSelect: (id: string) => void;
}

/** Page chrome for the standalone Just Jini app: a frosted top bar, a welcome banner, and the
 *  tab switcher (a floating pill bar at the bottom on phones, a pill control under the banner
 *  on larger screens). There is no Ulaa admin sidebar here. */
export default function JustJiniLayout({ children, tabs, active, onSelect }: JustJiniLayoutProps) {
  const { user, signOut } = useAuth();
  const confirm = useConfirm();
  const current = tabs.find(t => t.id === active) ?? tabs[0];

  // Brings the user back to where they were on each tab, after a switch or a refresh.
  useTabScrollMemory(active);

  // Once per load: delete images that belonged to drafts whose tab was closed
  // without saving or discarding them (see useSessionDraft).
  useEffect(() => {
    sweepAbandonedDraftUploads();
  }, []);

  const handleSignOut = async () => {
    if (hasAnyDraft()) {
      const ok = await confirm({
        title: 'Sign out?',
        message: 'You have unsaved changes. Signing out discards them. Sign out anyway?',
        confirmLabel: 'Sign out',
      });
      if (!ok) return;
    }
    // Nothing unsaved should outlive the session.
    discardAllDrafts();
    // The auth listener swaps the page for the sign-in screen once this resolves.
    await signOut();
  };

  const openAdmin = async (e: React.MouseEvent) => {
    // New-tab clicks and pages with nothing unsaved just follow the link.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || !hasAnyDraft()) return;
    e.preventDefault();
    const ok = await confirm({
      title: 'Leave Just Jini?',
      message: 'You have unsaved changes. Leave for the admin panel anyway?',
      confirmLabel: 'Leave',
    });
    if (ok) window.location.assign('/admin/dashboard');
  };

  // Same app behaviour as the Ulaa bottom bar: hide on scroll-down, show on scroll-up.
  const reduceMotion = useReducedMotion();
  const hidden = useHideOnScroll(active);

  // Which side the new tab's page slides in from (none on first load).
  const activeIndex = tabs.findIndex(t => t.id === active);
  const [move, setMove] = useState<{ index: number; dir?: 'next' | 'prev' }>({ index: activeIndex });
  if (move.index !== activeIndex) setMove({ index: activeIndex, dir: activeIndex > move.index ? 'next' : 'prev' });

  // Phones: flick left or right to move to the neighbouring tab.
  useEffect(() => {
    let start: { x: number; y: number; t: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      // The screen edges are left to the phone's own back gesture.
      if (e.touches.length !== 1 || !window.matchMedia('(max-width: 767px)').matches || t.clientX < 24 || t.clientX > window.innerWidth - 24 || busyHorizontally(e.target as HTMLElement)) { start = null; return; }
      start = { x: t.clientX, y: t.clientY, t: Date.now() };
    };
    const onEnd = (e: TouchEvent) => {
      const s = start;
      start = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < 90 || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - s.t > 600) return;
      if (window.getSelection()?.toString()) return;
      const next = tabs[activeIndex + (dx < 0 ? 1 : -1)];
      if (!next) return;
      haptic('select');
      onSelect(next.id);
    };
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchend', onEnd);
    };
  }, [tabs, activeIndex, onSelect]);

  const onTabsKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const i = tabs.findIndex(t => t.id === active);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].id;
    onSelect(next);
    document.getElementById(`jini-tab-${next}`)?.focus();
  };

  return (
    <div className="jini-surface min-h-screen flex flex-col">
      <header className="jini-glass sticky top-0 z-20" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto max-w-7xl h-16 px-4 sm:px-6 flex items-center justify-between">
          {/* A full page load: the admin panel is a separate app. */}
          <a href="/admin/dashboard" onClick={openAdmin} aria-label="Go to the Ulaa admin panel" className="flex items-center gap-3 min-w-0">
            <JiniLogoMark className="h-10 w-10" />
            <span className="jini-wordmark text-2xl truncate">justjini_</span>
          </a>

          <div className="flex items-center gap-2 shrink-0">
            {user?.email && (
              <span className="hidden md:inline max-w-[220px] truncate rounded-full bg-background-warm px-3 py-1.5 text-xs font-medium text-dark-muted">
                {user.email}
              </span>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="flex items-center justify-center w-10 h-10 rounded-full bg-background-warm text-primary-700 hover:bg-primary hover:text-white transition-colors"
            >
              <LogOut size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Bottom padding keeps content clear of the floating tab bar on phones. */}
      <main data-slide={move.dir} className="overflow-x-clip flex-1 min-w-0 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-32 md:pb-12">
        {/* Collabs has its own dashboard, so it skips the welcome banner. */}
        {active === 'collabs' ? <h1 className="sr-only">{current.heading}</h1> : (
        <section className="jini-hero rounded-2xl px-6 py-6 sm:px-8 sm:py-7 mb-5">
          <p className="relative flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-white/85">
            <Sparkle size={14} weight="fill" aria-hidden="true" />
            Welcome back, Jini
            <Heart size={12} weight="fill" aria-hidden="true" />
          </p>
          <h1 className="relative mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white">{current.heading}</h1>
          <p className="relative mt-1 max-w-xl text-sm sm:text-base text-white/90">{current.blurb}</p>
        </section>
        )}

        <motion.div
          layoutRoot
          data-toast-avoid
          role="tablist"
          aria-label="justjini_ sections"
          onKeyDown={onTabsKeyDown}
          className={`jini-nav fixed left-1/2 -translate-x-1/2 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex w-[calc(100%-2rem)] max-w-sm gap-1 rounded-full p-1.5 md:static md:translate-x-0 md:w-fit md:max-w-none md:mb-5 transition-[translate] duration-300 ease-out ${hidden ? 'max-md:translate-y-[calc(100%+2rem)]' : ''}`}
        >
          {tabs.map(({ id, label, icon: TabIcon }) => {
            const selected = id === active;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`jini-tab-${id}`}
                aria-selected={selected}
                aria-controls={`jini-panel-${id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => {
                  // Like a native tab bar: tapping the tab you're on scrolls back to the top.
                  if (selected) window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
                  else onSelect(id);
                }}
                className="jini-tab relative isolate active:scale-95 flex-1 md:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full px-4 md:px-6 text-sm font-semibold"
              >
                {selected && (
                  <motion.span
                    aria-hidden="true"
                    layoutId="jini-tab-pill"
                    transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 30, mass: 0.9 }}
                    className="jini-tab-pill absolute inset-0 -z-10 rounded-full"
                  />
                )}
                <TabIcon size={18} weight={selected ? 'fill' : 'regular'} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </motion.div>

        {children}
      </main>

      {/* Phones use a second tap on the current tab instead. */}
      <div className="hidden md:contents"><ScrollToTopButton leftClass="left-4" /></div>
    </div>
  );
}
