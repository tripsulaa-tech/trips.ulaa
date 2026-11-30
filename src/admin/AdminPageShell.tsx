import type { ReactNode } from 'react';
import AdminLayout from './AdminLayout';

interface AdminPageShellProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  scrollRestorationReady?: boolean;
  /** When true the page is rendered inside another admin page (e.g. a tab
   *  of Just Jini), which already provides the AdminLayout chrome, so only
   *  the content is rendered. */
  embedded?: boolean;
}

export default function AdminPageShell({ embedded = false, children, ...layoutProps }: AdminPageShellProps) {
  if (embedded) return <>{children}</>;
  return <AdminLayout {...layoutProps}>{children}</AdminLayout>;
}
