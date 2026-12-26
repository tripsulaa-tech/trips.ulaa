import { useEffect, useState } from 'react';
import {
  BellRinging as BellRing,
  BellSlash as BellOff,
} from '@phosphor-icons/react';
import {
  getPushSubscriptionStatus,
  subscribeToPush,
  unsubscribeFromPush,
} from '../services/push';
import { useAlert } from '../components/ui/useAlert';

type Status = 'unsupported' | 'denied' | 'subscribed' | 'not-subscribed' | 'loading';

export default function PushNotificationToggle() {
  const alert = useAlert();
  const [status, setStatus] = useState<Status>('loading');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;

    getPushSubscriptionStatus()
      .then(current => {
        if (mounted) setStatus(current);
      })
      .catch(() => {
        if (mounted) setStatus('unsupported');
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (status === 'unsupported' || status === 'loading') return null;

  const handleClick = async () => {
    setBusy(true);
    try {
      if (status === 'subscribed') {
        await unsubscribeFromPush();
        setStatus('not-subscribed');
      } else {
        await subscribeToPush();
        setStatus('subscribed');
      }
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      alert(message);
      setStatus(await getPushSubscriptionStatus());
    } finally {
      setBusy(false);
    }
  };

  if (status === 'denied') {
    return (
      <button
        type="button"
        onClick={() => alert('Allow notifications in the browser’s site settings, then reload Ulaa. In-app alerts still appear in your inbox.')}
        title="Notifications are blocked in your browser settings" 
        aria-label="Notifications are blocked in your browser settings"
        className="inline-flex items-center justify-center p-2 rounded-full text-dark-muted min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
      >
        <BellOff size={18} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={busy}
      title={status === 'subscribed' ? 'Disable push notifications on this device' : 'Enable push notifications on this device'}
      aria-label={status === 'subscribed' ? 'Disable push notifications on this device' : 'Enable push notifications on this device'}
      aria-pressed={status === 'subscribed'}
      className="flex items-center gap-1 text-xs p-2 rounded-full text-dark hover:bg-background-warm transition-colors disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
    >
      {status === 'subscribed' ? <BellRing size={18} className="text-primary" aria-hidden="true" /> : <BellOff size={18} aria-hidden="true" />}
      <span className="hidden lg:inline">{status === 'subscribed' ? 'Push on' : 'Enable alerts'}</span>
    </button>
  );
}
