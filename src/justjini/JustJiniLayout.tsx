import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { SignOut as LogOut } from '@phosphor-icons/react';
import { useAuth } from '../context/useAuth';
import { useConfirm } from '../components/ui/useConfirm';
import ScrollToTopButton from '../components/layout/ScrollToTopButton';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { sweepAbandonedDraftUploads, discardAllDrafts, hasAnyDraft } from '../hooks/useSessionDraft';

/** The round "J" mark used in the header and on the sign-in screen. */
export function JiniLogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`${className} rounded-full bg-primary text-white flex items-center justify-center font-display font-bold shrink-0 select-none`}
      style={{ fontSize: '1.1em' }}
    >
      J
    </div>
  );
}

interface JustJiniLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
}

/** Page chrome for the standalone Just Jini app: a slim top bar with the app
 *  name and sign-out, and no Ulaa admin sidebar. */
export default function JustJiniLayout({ children, title, subtitle }: JustJiniLayoutProps) {
  const { user, signOut } = useAuth();
  const confirm = useConfirm();
  const location = useLocation();

  // Brings the admin back to where they were scrolled after a refresh.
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

  return (
    <div className="bg-background min-h-screen flex flex-col">
      <header
        className="bg-white border-b border-background-warm px-4 sm:px-6 lg:px-8 min-h-[64px] sm:min-h-[76px] flex items-center justify-between sticky top-0 z-20"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <JiniLogoMark className="h-10 w-10" />
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-dark truncate">{title}</h1>
            {subtitle && <p className="text-sm text-dark-muted mt-0.5 hidden sm:block truncate">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {user?.email && <span className="text-xs text-dark-muted hidden md:inline truncate max-w-[200px]">{user.email}</span>}
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign Out"
            aria-label="Sign Out"
            className="flex items-center justify-center w-10 h-10 rounded-md text-dark-muted hover:bg-background-warm hover:text-primary transition-colors"
          >
            <LogOut size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="flex-1 min-w-0 p-4 sm:p-6 mx-auto w-full max-w-7xl">{children}</main>

      <ScrollToTopButton leftClass="left-4" />
    </div>
  );
}
