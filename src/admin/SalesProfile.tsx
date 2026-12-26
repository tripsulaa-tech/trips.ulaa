import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CaretRight, Coins, Globe, Key, ListChecks, SignOut } from '@phosphor-icons/react';
import AdminLayout from './AdminLayout';
import ChangePasswordModal from './ChangePasswordModal';
import NavBadge from './NavBadge';
import { useNavBadges } from './useNavBadges';
import { useSalesName } from './useSalesName';
import { useAuth } from '../context/useAuth';
import { useConfirm } from '../components/ui/useConfirm';
import { discardAllDrafts, hasAnyDraft } from '../hooks/useSessionDraft';

const ROW = 'flex min-h-[52px] w-full items-center gap-3 rounded-lg bg-white px-4 py-3 text-left shadow-card transition-colors active:bg-background-warm outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';

/** One menu line: icon, label, optional badge, arrow. A link when `to` is given, else a button. */
function Row({ icon, label, badge, to, onClick }: { icon: ReactNode; label: string; badge?: ReactNode; to?: string; onClick?: () => void }) {
  const body = (
    <>
      <span className="shrink-0 text-primary" aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-body font-semibold text-dark">{label}</span>
      {badge}
      <CaretRight size={16} className="shrink-0 text-dark-muted" aria-hidden="true" />
    </>
  );
  return to
    ? <Link to={to} className={ROW}>{body}</Link>
    : <button type="button" onClick={onClick} className={`${ROW} focus-visible:ring-2 focus-visible:ring-primary`}>{body}</button>;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-2 text-meta font-semibold uppercase tracking-wide text-dark-muted">{title}</h2>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

/** The salesperson's own menu: who is signed in, where to go, password and sign out. */
export default function SalesProfile() {
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const name = useSalesName() ?? 'Sales';
  const badges = useNavBadges();
  const [pwOpen, setPwOpen] = useState(false);
  const icon = { size: 20 };

  if (role !== 'sales') return <Navigate to="/admin/dashboard" replace />;

  async function handleSignOut() {
    if (hasAnyDraft()) {
      const ok = await confirm({ title: 'Sign out?', message: 'You have unsaved changes. Signing out discards them. Sign out anyway?', confirmLabel: 'Sign out' });
      if (!ok) return;
    }
    discardAllDrafts();
    await signOut();
    navigate('/admin');
  }

  return (
    <AdminLayout title="Profile">
      <div className="mx-auto max-w-md space-y-5">
        <div className="flex items-center gap-4 rounded-lg bg-white p-4 shadow-card">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary font-display text-xl font-bold text-white" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-bold leading-tight text-dark">{name}</p>
            <p className="truncate text-xs text-dark-muted">{user?.email}</p>
          </div>
        </div>

        {/* Only what the bottom bar does not already have. */}
        <Group title="My work">
          <Row icon={<Coins {...icon} />} label="My Earnings" to="/admin/referrals" badge={<NavBadge count={badges.referrals ?? 0} tone="good" />} />
          <Row icon={<ListChecks {...icon} />} label="Waitlist" to="/admin/waitlist" badge={<NavBadge count={badges.waitlist ?? 0} />} />
        </Group>

        <Group title="Account">
          <Row icon={<Key {...icon} />} label="Change password" onClick={() => setPwOpen(true)} />
          <Row icon={<Globe {...icon} />} label="View website" to="/" />
        </Group>

        <button type="button" onClick={() => { void handleSignOut(); }} className="flex h-11 w-full items-center justify-center gap-2 rounded-md text-sm font-button font-semibold text-dark outline-none active:bg-background-warm focus-visible:ring-2 focus-visible:ring-primary">
          <SignOut size={18} aria-hidden="true" /> Sign out
        </button>
      </div>
      <ChangePasswordModal isOpen={pwOpen} onClose={() => setPwOpen(false)} />
    </AdminLayout>
  );
}
