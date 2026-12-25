import { useState } from 'react';
import GoogleMark from './GoogleMark';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { currentPlace } from '../../context/signInNext';
import { CUSTOMER_GOOGLE_LOGIN_ENABLED, CUSTOMER_LOGIN_ENABLED } from '../../constants/features';
import { keepTypedDetails } from '../../utils/signInDraft';
import type { RebookPerson } from '../../utils/rebookPrefill';

/** Optional nudge under the booking form's heading for visitors who aren't signed in. Booking never requires it. */
export default function BookingSignInHint({ getTyped }: { getTyped: () => RebookPerson }) {
  const { user, loading, signInWithGoogle } = useCustomerAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!CUSTOMER_LOGIN_ENABLED || !CUSTOMER_GOOGLE_LOGIN_ENABLED || loading || user) return null;

  const signIn = async () => {
    setBusy(true);
    setError('');
    keepTypedDetails(getTyped());
    // Come back to this trip with the booking form open, keeping the rest of the address.
    const back = new URL(window.location.href);
    back.searchParams.set('book', '1');
    const result = await signInWithGoogle(currentPlace(back));
    if (!result.ok) { setBusy(false); setError(result.message); }
  };

  return (
    <div className="rounded-md border-2 border-dashed border-[#D2B986] bg-[#F3E3BF]/40 p-3">
      <p className="text-sm lg:whitespace-nowrap text-dark-muted">
        <span className="font-semibold text-dark">Book faster next time.</span> Save your details and fill this form automatically.
      </p>
      {/* Box and border match the ticket and its inputs; the G keeps Google’s own colours. */}
      <button type="button" onClick={() => void signIn()} disabled={busy}
        className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 mt-2 flex min-h-[44px] w-full items-center justify-center gap-3 rounded-md border-2 border-[#D5C29A] bg-white px-4 text-sm font-semibold text-dark transition-colors hover:border-primary disabled:opacity-60">
        <GoogleMark />
        {busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-danger-fg">{error}</p>}
    </div>
  );
}
