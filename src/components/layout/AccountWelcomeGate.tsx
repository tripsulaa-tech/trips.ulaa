import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AccountGuide from '../ui/AccountGuide';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { CUSTOMER_LOGIN_ENABLED } from '../../constants/features';

export const GUIDE_SEEN_KEY = 'ulaa-account-guide-seen';
const DELAY_MS = 4000;
// Places where a pop-up would get in the way: staff screens, sign-in itself, the account page, live game rooms.
const SKIP = [/^\/admin/, /^\/sign-in/, /^\/me/, /^\/play\//, /^\/justjini/, /^\/privacy/, /^\/terms/];

/**
 * Shows the "Meet My Account" guide once per device to anyone who opens the site or app signed out,
 * so new and returning travellers both learn the account exists and that Google sign-in is all it takes.
 * Does nothing while customer login is switched off.
 */
export default function AccountWelcomeGate() {
  const { user, loading } = useCustomerAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const blocked = !CUSTOMER_LOGIN_ENABLED || loading || !!user || SKIP.some((r) => r.test(pathname));

  useEffect(() => {
    if (blocked) return;
    try { if (localStorage.getItem(GUIDE_SEEN_KEY)) return; } catch { return; }
    const id = window.setTimeout(() => setOpen(true), DELAY_MS);
    return () => window.clearTimeout(id);
  }, [blocked]);

  if (blocked && !open) return null;
  const close = () => {
    try { localStorage.setItem(GUIDE_SEEN_KEY, '1'); } catch { /* private mode: it may show again next visit */ }
    setOpen(false);
  };
  return <AccountGuide open={open && !blocked} onClose={close} />;
}
