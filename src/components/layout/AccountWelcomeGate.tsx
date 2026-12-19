import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import SignInPrompt from '../ui/SignInPrompt';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { CUSTOMER_LOGIN_ENABLED } from '../../constants/features';

export const GUIDE_SEEN_KEY = 'ulaa-signin-prompt-dismissed';
const DELAY_MS = 1800;
/** After "Maybe later" we leave people alone for a week, then ask once more. */
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function snoozed(): boolean {
  try {
    const at = Number(localStorage.getItem(GUIDE_SEEN_KEY));
    return !!at && Date.now() - at < SNOOZE_MS;
  } catch { return true; } // storage blocked: don't nag on every visit
}

/**
 * Asks signed-out visitors to sign in when they open the Home page: a small, skippable card that also tells
 * people who already booked with us that they can sign in too. Does nothing while customer login is off.
 */
export default function AccountWelcomeGate() {
  const { user, loading } = useCustomerAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const blocked = !CUSTOMER_LOGIN_ENABLED || loading || !!user || pathname !== '/';

  useEffect(() => {
    if (blocked || snoozed()) return;
    const id = window.setTimeout(() => setOpen(true), DELAY_MS);
    return () => window.clearTimeout(id);
  }, [blocked]);

  const close = () => {
    try { localStorage.setItem(GUIDE_SEEN_KEY, String(Date.now())); } catch { /* private mode: it may show again next visit */ }
    setOpen(false);
  };
  return <SignInPrompt open={open && !blocked} onClose={close} />;
}
