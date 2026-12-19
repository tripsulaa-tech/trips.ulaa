import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useToast } from '../ui/useToast';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { clearAccountUpdates, groupUpdates, refreshAccountUpdates, useAccountUpdates } from '../../hooks/useAccountUpdates';

const FIELD: Record<string, string> = { name: 'name', age: 'age', city: 'city', phone: 'phone number', email: 'email', emergency_contact: 'emergency contact', other: 'details' };
const POLL_MS = 60_000;
const toasted = new Set<string>();

/**
 * For a signed-in customer: keeps the account badge current and pops a toast when our team has handled
 * a change request (applied, closed or declined), wherever they are on the site. Renders nothing.
 */
export default function AccountUpdatesWatcher() {
  const { user } = useCustomerAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { items } = useAccountUpdates();
  const userId = user?.id;
  const staffArea = pathname.startsWith('/admin');

  useEffect(() => {
    if (!userId) { clearAccountUpdates(); return; }
    if (staffArea) return;
    void refreshAccountUpdates();
    const id = window.setInterval(() => { void refreshAccountUpdates(); }, POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') void refreshAccountUpdates(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [userId, staffArea]);

  useEffect(() => {
    if (!userId || staffArea) return;
    for (const g of groupUpdates(items)) {
      if (g.rows.every((r) => toasted.has(r.id))) continue;
      g.rows.forEach((r) => toasted.add(r.id));
      const first = g.rows[0];
      const trip = first.trip_title ?? (first.enquiry_id ? 'your booking' : 'your account');
      const what = [...new Set(g.rows.map((r) => FIELD[r.field] ?? 'details'))].join(', ');
      const action = pathname === '/me' ? undefined : { label: 'View', onClick: () => navigate('/me') };
      if (first.status === 'rejected') toast.warning(`We couldn't change your ${what} on ${trip}. Message us on WhatsApp if you need help.`, { title: 'Change not applied', action });
      else if (first.applied) toast.success(`Your ${what} on ${trip} has been updated.`, { title: 'Change approved', action });
      else toast.info(`Our team has reviewed your request for ${trip} (${what}).`, { title: 'Request reviewed', action });
    }
  }, [items, userId, staffArea, pathname, navigate, toast]);

  return null;
}
