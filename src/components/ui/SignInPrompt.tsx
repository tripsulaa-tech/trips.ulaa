import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { UserCircle, X } from '@phosphor-icons/react';
import Button from './Button';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { currentPlace, signInPath } from '../../context/signInNext';
import { CUSTOMER_GOOGLE_LOGIN_ENABLED } from '../../constants/features';

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * A small, app-themed "sign in" card for the Home page: a bottom card on phones, a centred one on bigger
 * screens. Skippable (tap Maybe later, the X, the backdrop or press Escape). It also tells people who have
 * already booked with us that signing in with the same email brings their trips along.
 */
export default function SignInPrompt({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { signInWithGoogle } = useCustomerAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  async function signIn() {
    if (busy) return;
    if (!CUSTOMER_GOOGLE_LOGIN_ENABLED) { onClose(); navigate(signInPath(window.location)); return; }
    setBusy(true);
    setErr(null);
    const r = await signInWithGoogle(currentPlace());
    if (!r.ok) { setBusy(false); setErr(r.message); }
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[300] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Sign in to Ulaa">
          <motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className="relative w-full max-w-sm rounded-t-2xl bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-warm-lg sm:rounded-2xl"
            initial={reduce ? { opacity: 0 } : { y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: 40, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <button type="button" onClick={onClose} aria-label="Close" className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-dark-muted hover:bg-background-warm">
              <X size={18} aria-hidden="true" />
            </button>

            <div className="flex items-center gap-3 pr-8">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><UserCircle size={28} aria-hidden="true" /></span>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold leading-tight text-dark">Sign in to Ulaa</h2>
                <p className="text-xs text-dark-muted">Your trips, payments and photos in one place.</p>
              </div>
            </div>

            <p className="mt-3 rounded-lg bg-background px-3 py-2 text-xs text-dark">
              <span className="font-semibold">Travelled or booked with us before?</span> Sign in with the same email and your trips appear automatically.
            </p>

            {err && <p role="alert" className="mt-2 text-xs text-danger-fg">{err}</p>}

            <div className="mt-4 space-y-2">
              <Button variant="primary" size="md" fullWidth onClick={() => { void signIn(); }} disabled={busy}>
                <span className="flex items-center justify-center gap-2">
                  {CUSTOMER_GOOGLE_LOGIN_ENABLED && <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white"><GoogleMark /></span>}
                  {busy ? 'Opening Google…' : CUSTOMER_GOOGLE_LOGIN_ENABLED ? 'Continue with Google' : 'Sign in'}
                </span>
              </Button>
              <Button variant="ghost" size="md" fullWidth onClick={onClose}>Maybe later</Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
