import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { SignOut as LogOut, Sparkle, Heart, type Icon } from '@phosphor-icons/react';
import { useAuth } from '../context/useAuth';
import { useConfirm } from '../components/ui/useConfirm';
import ScrollToTopButton from '../components/layout/ScrollToTopButton';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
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
  const location = useLocation();
  const current = tabs.find(t => t.id === active) ?? tabs[0];

  // Brings the user back to where they were scrolled after a refresh.
  useScrollRestoration(location.pathname, true);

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
          <div className="flex items-center gap-3 min-w-0">
            <JiniLogoMark className="h-10 w-10" />
            <span className="jini-wordmark text-2xl truncate">justjini_</span>
          </div>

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
      <main className="flex-1 min-w-0 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-32 md:pb-12">
        <section className="jini-hero rounded-3xl px-6 py-6 sm:px-8 sm:py-7 mb-5">
          <p className="relative flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-white/85">
            <Sparkle size={14} weight="fill" aria-hidden="true" />
            Welcome back, Jini
            <Heart size={12} weight="fill" aria-hidden="true" />
          </p>
          <h1 className="relative mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white">{current.heading}</h1>
          <p className="relative mt-1 max-w-xl text-sm sm:text-base text-white/90">{current.blurb}</p>
        </section>

        <div
          role="tablist"
          aria-label="justjini_ sections"
          onKeyDown={onTabsKeyDown}
          className="jini-nav fixed left-1/2 -translate-x-1/2 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex w-[calc(100%-2rem)] max-w-sm gap-1 rounded-full p-1.5 md:static md:translate-x-0 md:w-fit md:max-w-none md:mb-5"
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
                onClick={() => onSelect(id)}
                className="jini-tab flex-1 md:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full px-4 md:px-6 text-sm font-semibold"
              >
                <TabIcon size={18} weight={selected ? 'fill' : 'regular'} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        {children}
      </main>

      <ScrollToTopButton leftClass="left-4" />
    </div>
  );
}
