import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/layout/Layout';
import Button from '../components/ui/Button';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { usePageMeta } from '../hooks/usePageMeta';
import { pageTitle } from '../constants/site';
import { safeNextPath } from '../utils/safeNextPath';
import { CUSTOMER_EMAIL_CODE_ENABLED, CUSTOMER_GOOGLE_LOGIN_ENABLED } from '../constants/features';
import { SIGN_IN_NEXT_KEY } from '../context/signInNext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESEND_SECONDS = 60;
const inputClass =
  'w-full px-4 py-3 rounded-md border-2 border-background-warm bg-background font-body text-dark placeholder-dark-muted/75 transition-all duration-200 outline-none focus:border-primary focus:bg-white';

const GOOGLE_FAILED = CUSTOMER_EMAIL_CODE_ENABLED
  ? "Google sign-in didn't complete. Please try again, or use an email code instead."
  : "Google sign-in didn't complete. Please try again.";

function readStoredNext(): string | null {
  try { return sessionStorage.getItem(SIGN_IN_NEXT_KEY); } catch { return null; }
}
function clearStoredNext() {
  try { sessionStorage.removeItem(SIGN_IN_NEXT_KEY); } catch { /* ignore */ }
}

/** True when Google (or Supabase) sent the customer back here with an error, e.g. they pressed Cancel. */
function returnedWithError(params: URLSearchParams): boolean {
  if (params.get('error') || params.get('error_code')) return true;
  return /[#&]error(_code|_description)?=/.test(window.location.hash);
}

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

/** Sign in with Google (the default), plus an emailed one-time code when VITE_CUSTOMER_EMAIL_CODE=true. No password to remember; the same screen creates the account the first time. */
export default function SignInPage() {
  usePageMeta({
    title: pageTitle('Sign in'),
    description: 'Sign in to see your Ulaa trips, bookings and payments.',
    path: '/sign-in',
  });

  const { user, loading, sendCode, verifyCode, signInWithGoogle } = useCustomerAuth();
  const [params] = useSearchParams();
  // After Google the page reloads, so the destination comes back from sessionStorage, not the address.
  const next = safeNextPath(params.get('next') ?? readStoredNext());

  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => (returnedWithError(params) ? GOOGLE_FAILED : null));
  const [cooldown, setCooldown] = useState(0);
  const [googleBusy, setGoogleBusy] = useState(false);

  // Signed in: the stored destination has done its job.
  useEffect(() => {
    if (!loading && user) clearStoredNext();
  }, [loading, user]);

  // Count down until another code may be requested (Supabase also enforces its own wait).
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => setCooldown(c => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  if (!loading && user) return <Navigate to={next} replace />;

  const requestCode = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (!EMAIL_RE.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await sendCode(email);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setStep('code');
    setCode('');
    setCooldown(RESEND_SECONDS);
  };

  const continueWithGoogle = async () => {
    if (busy || googleBusy) return;
    setGoogleBusy(true);
    setError(null);
    const result = await signInWithGoogle(next);
    // On success the browser is already on its way to Google, so only a failure needs handling.
    if (!result.ok) {
      setGoogleBusy(false);
      setError(result.message);
    }
  };

  const submitCode = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (code.replace(/\D/g, '').length < 6) {
      setError('Enter the code from your email.');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await verifyCode(email, code);
    setBusy(false);
    // On success the session arrives from Supabase and the redirect above takes over.
    if (!result.ok) setError(result.message);
  };

  return (
    <Layout>
      <section className="flex min-h-[70vh] items-start justify-center bg-background px-4 pb-16 pt-28 sm:pt-32">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-warm sm:p-8">
          <h1 className="font-display text-2xl font-bold text-dark sm:text-3xl">Sign in</h1>
          <p className="mt-2 text-sm text-dark-muted">
            {!CUSTOMER_EMAIL_CODE_ENABLED
              ? 'Sign in with your Google account. New here? Your account is created the first time you sign in. Use the Google account with the same email you booked with to see your trips.'
              : step === 'email'
                ? "We'll email you a code. No password needed. Use the same email you booked with to see your trips."
                : `We sent a code to ${email.trim()}. It can take a minute to arrive; check your spam folder too.`}
          </p>

          {!CUSTOMER_EMAIL_CODE_ENABLED ? (
            <div className="mt-6 space-y-4">
              {error && <p id="signin-error" role="alert" className="text-sm text-danger-fg">{error}</p>}
              <button
                type="button"
                onClick={() => { void continueWithGoogle(); }}
                disabled={googleBusy}
                aria-busy={googleBusy || undefined}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-3 rounded-md border-2 border-background-warm bg-white px-4 py-2.5 font-button text-base font-semibold text-dark shadow-warm transition-colors hover:bg-background disabled:cursor-not-allowed disabled:opacity-60"
              >
                <GoogleMark />
                {googleBusy ? 'Opening Google…' : 'Continue with Google'}
              </button>
            </div>
          ) : step === 'email' ? (
            <form onSubmit={requestCode} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="signin-email" className="mb-1.5 block text-sm font-medium text-dark">Email</label>
                <input
                  id="signin-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  aria-invalid={!!error}
                  aria-describedby={error ? 'signin-error' : undefined}
                  className={inputClass}
                />
              </div>
              {error && <p id="signin-error" role="alert" className="text-sm text-danger-fg">{error}</p>}
              <Button type="submit" variant="primary" size="md" fullWidth loading={busy} disabled={googleBusy}>
                Email me a code
              </Button>
              {CUSTOMER_GOOGLE_LOGIN_ENABLED && (
                <>
                  <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-dark-muted" aria-hidden="true">
                    <span className="h-px flex-1 bg-background-warm" />
                    or
                    <span className="h-px flex-1 bg-background-warm" />
                  </div>
                  <button
                    type="button"
                    onClick={() => { void continueWithGoogle(); }}
                    disabled={busy || googleBusy}
                    aria-busy={googleBusy || undefined}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-3 rounded-md border-2 border-background-warm bg-white px-4 py-2.5 font-button text-sm font-semibold text-dark transition-colors hover:bg-background disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-[48px] sm:text-base"
                  >
                    <GoogleMark />
                    {googleBusy ? 'Opening Google…' : 'Continue with Google'}
                  </button>
                </>
              )}
            </form>
          ) : (
            <form onSubmit={submitCode} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="signin-code" className="mb-1.5 block text-sm font-medium text-dark">Code from your email</label>
                <input
                  id="signin-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={10}
                  value={code}
                  onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  aria-invalid={!!error}
                  aria-describedby={error ? 'signin-error' : undefined}
                  className={`${inputClass} text-center font-display text-xl tracking-[0.3em]`}
                />
              </div>
              {error && <p id="signin-error" role="alert" className="text-sm text-danger-fg">{error}</p>}
              <Button type="submit" variant="primary" size="md" fullWidth loading={busy}>
                Sign in
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() => { setStep('email'); setError(null); }}
                  className="font-medium text-primary hover:underline"
                >
                  Use a different email
                </button>
                <button
                  type="button"
                  onClick={() => requestCode()}
                  disabled={cooldown > 0 || busy}
                  className="font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-dark-muted disabled:no-underline"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-dark-muted">
            By continuing you agree to our{' '}
            <Link to="/terms" className="font-medium text-primary hover:underline">Terms of Service</Link>
            {' '}and{' '}
            <Link to="/privacy" className="font-medium text-primary hover:underline">Privacy Policy</Link>.
          </p>
        </div>
      </section>
    </Layout>
  );
}
