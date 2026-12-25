import { getCaptchaToken } from '../utils/captcha';
import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/useAuth';
import { supabase } from '../services/supabase';
import { passwordResetRedirectUrl } from '../context/passwordReset';
import { clearGoogleError, peekGoogleError, signInWithGoogle } from '../context/staffGoogle';
import GoogleMark from '../components/ui/GoogleMark';
import { greeting, rememberedName } from '../utils/rememberedNames';
import { useBranding, brandingImgFallback } from '../hooks/useBranding';
import Button from '../components/ui/Button';
import PasswordInput from '../components/ui/PasswordInput';
import AdminMfaStep from './AdminMfaStep';
import SalesOnboardingStep from './SalesOnboardingStep';
import { getEmailDomainSuggestions } from '../constants/emailDomains';
import KeyboardNavSuggestionDropdown from '../components/ui/KeyboardNavSuggestionDropdown';
import { handleSuggestionKeyDown } from '../components/ui/suggestionKeyNav';
import {
  WarningCircle as AlertCircle,
} from '@phosphor-icons/react';

// How many rows to show at once in the email-domain suggestion dropdown.
const MAX_EMAIL_SUGGESTIONS = 6;

interface AdminLoginProps {
  /** Heading; defaults to a time-of-day greeting. */
  title?: string;
  subtitle?: string;
  /** Replaces the Ulaa logo above the heading (used by the standalone Just Jini app,
   *  which shares this sign-in flow but is not part of the Ulaa admin). */
  logo?: ReactNode;
}

export default function AdminLogin({
  title,
  subtitle = 'Sign in to manage Ulaa trips and enquiries.',
  logo,
}: AdminLoginProps = {}) {
  const { urls: brand } = useBranding();
  const { signIn, mfa } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Shown under the Google button; starts with the reason if Google sign-in just failed.
  const [googleError, setGoogleError] = useState(peekGoogleError);
  const [googleLoading, setGoogleLoading] = useState(false);
  useEffect(() => {
    clearGoogleError();
    // Coming back from Google with the Back button can restore the page as it
    // was, with the button still spinning.
    const reset = () => setGoogleLoading(false);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);
  // "Forgot password?" turns the same card into an email-only form.
  const [mode, setMode] = useState<'signin' | 'forgot'>('signin');
  const [resetSent, setResetSent] = useState(false);

  // Filled in as soon as the typed email matches someone who has signed in here.
  const name = rememberedName(email);
  const heading = title ?? (name ? `${greeting()}, ${name}` : `${greeting()}!`);

  // Email-domain suggestions — once the admin's typed "@", offer the
  // common domains (Gmail first) that match whatever's typed after it,
  // so "admin@gm" can become "admin@gmail.com" in one tap/Enter instead
  // of typing the rest out. Purely a convenience for the domain half;
  // any domain can still be typed out in full.
  const [emailSuggestionsOpen, setEmailSuggestionsOpen] = useState(false);
  const [emailSuggestions, setEmailSuggestions] = useState<string[]>([]);
  const [emailSuggestionIndex, setEmailSuggestionIndex] = useState(-1);

  const handleEmailInput = (value: string) => {
    setEmail(value);

    const matches = getEmailDomainSuggestions(value, MAX_EMAIL_SUGGESTIONS);
    setEmailSuggestions(matches);
    setEmailSuggestionIndex(-1);
    setEmailSuggestionsOpen(matches.length > 0);
  };

  const selectEmailSuggestion = (suggestion: string) => {
    setEmail(suggestion);
    setEmailSuggestionsOpen(false);
    setEmailSuggestionIndex(-1);
  };

  const handleEmailKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) =>
    handleSuggestionKeyDown(e, emailSuggestions, emailSuggestionsOpen, emailSuggestionIndex, setEmailSuggestionIndex, selectEmailSuggestion, setEmailSuggestionsOpen);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      setGoogleError('');
      await signIn(email, password);
    } catch (err) {
      console.error(err);
      // Only a genuine credentials failure should say "wrong password". If the
      // sign-in service itself is down, over quota (402) or unreachable, say so,
      // otherwise a correct password looks like it was rejected.
      const e = err as { status?: number; name?: string } | null;
      const status = typeof e?.status === 'number' ? e.status : undefined;
      if (status === 429) {
        setError('Too many attempts. Please wait a minute and try again.');
      } else if (
        e?.name === 'AuthRetryableFetchError' ||
        status === 0 ||
        status === 402 ||
        (status !== undefined && status >= 500)
      ) {
        setError("Can't reach the sign-in service right now, so your password hasn't been checked. Please try again shortly.");
      } else {
        setError('Invalid email or password. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    try {
      setGoogleLoading(true);
      setError('');
      setGoogleError('');
      await signInWithGoogle();
    } catch (err) {
      console.error(err);
      setGoogleError("Couldn't start Google sign-in. Please try again.");
      setGoogleLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: passwordResetRedirectUrl(),
        captchaToken: await getCaptchaToken(),
      });
      if (resetError && (resetError.status === 429 || /rate limit|too many/i.test(resetError.message))) {
        setError('Too many requests. Please wait a few minutes and try again.');
        return;
      }
      // Same message whether or not the address has an account, so this form
      // can't be used to find out who is on the admin list.
      setResetSent(true);
    } catch (err) {
      console.error(err);
      setError("Couldn't send the reset email right now. Please try again shortly.");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: 'signin' | 'forgot') => {
    setMode(next);
    setError('');
    setResetSent(false);
  };

  const inputClass = `w-full px-4 py-3 rounded-md border-2 border-background-warm bg-background font-body text-dark placeholder-dark-muted/75 transition-all duration-200 outline-none focus:border-primary focus:bg-white`;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          {logo ?? <img src={brand.admin_logo} onError={brandingImgFallback('admin_logo')} alt="Ulaa" className="h-28 mx-auto mb-4" />}
          <h1 aria-live="polite" className="font-display text-3xl font-bold text-dark break-words">{heading}</h1>
          <p className="text-dark-muted text-sm mt-1">{subtitle}</p>
        </div>

        {mfa?.kind === 'onboard' ? <SalesOnboardingStep /> : mfa ? <AdminMfaStep mfa={mfa} /> : (
        <div className="bg-white rounded-lg shadow-warm-lg p-8">
          {mode === 'signin' && (
            <>
              <Button type="button" variant="outline" size="lg" fullWidth loading={googleLoading} onClick={() => void handleGoogle()}>
                <span className="inline-flex items-center justify-center gap-2">
                  <GoogleMark />
                  Continue with Google
                </span>
              </Button>
              {googleError && (
                <div role="alert" className="flex items-center gap-2 text-danger-fg bg-danger-bg rounded-md p-3 mt-3">
                  <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
                  <p className="text-sm">{googleError}</p>
                </div>
              )}
              <div className="flex items-center gap-3 my-5">
                <span className="h-px flex-1 bg-background-warm" aria-hidden="true" />
                <span className="text-xs text-dark-muted">or sign in with email</span>
                <span className="h-px flex-1 bg-background-warm" aria-hidden="true" />
              </div>
            </>
          )}
          <form onSubmit={mode === 'forgot' ? handleReset : handleSubmit} className="space-y-5">
            {mode === 'forgot' && (
              <p className="text-sm text-dark-muted">Enter your account email and we'll send you a link to choose a new password.</p>
            )}
            <div className="relative">
              <label htmlFor="admin-email" className="block text-sm font-medium text-dark mb-1">Email</label>
              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={e => handleEmailInput(e.target.value)}
                onKeyDown={handleEmailKeyDown}
                onBlur={() => setEmailSuggestionsOpen(false)}
                required
                placeholder="you@example.com"
                className={inputClass}
                autoComplete="email"
                aria-invalid={!!error}
              />
              {emailSuggestionsOpen && (
                <KeyboardNavSuggestionDropdown items={emailSuggestions} activeIndex={emailSuggestionIndex} onSelect={selectEmailSuggestion} />
              )}
            </div>
            {mode === 'signin' && (
            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium text-dark mb-1">Password</label>
              <PasswordInput
                id="admin-password"
                value={password}
                onChange={setPassword}
                required
                placeholder="••••••••"
                className={inputClass}
                autoComplete="current-password"
                invalid={!!error}
                describedBy={error ? 'admin-login-error' : undefined}
              />
            </div>
            )}

            {error && (
              <div id="admin-login-error" role="alert" className="flex items-center gap-2 text-danger-fg bg-danger-bg rounded-md p-3">
                <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
                <p className="text-sm">{error}</p>
              </div>
            )}

            {resetSent && (
              <p role="status" className="text-sm text-success-fg bg-success-bg rounded-md p-3">
                If that email has an account, a reset link is on its way. Check your inbox (and spam), then open the link on this device.
              </p>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
              {mode === 'forgot' ? 'Send reset link' : 'Sign In'}
            </Button>

            <p className="text-center">
              <button
                type="button"
                onClick={() => switchMode(mode === 'forgot' ? 'signin' : 'forgot')}
                className="text-sm text-primary underline underline-offset-2 hover:text-primary-dark min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                {mode === 'forgot' ? 'Back to sign in' : 'Forgot password?'}
              </button>
            </p>
          </form>
        </div>
        )}
      </motion.div>
    </div>
  );
}
