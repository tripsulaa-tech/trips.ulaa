import { useEffect, useState } from 'react';
import { WifiSlash } from '@phosphor-icons/react';
import { overlayZ } from './overlayShell';

/** Covers the app while the device has no internet. The page underneath stays as it was, so nothing typed is lost. */
export default function OfflineScreen() {
  const [offline, setOffline] = useState(() => !navigator.onLine);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  if (!offline) return null;
  return (
    <div role="alertdialog" aria-modal="true" aria-label="You're offline" className={`fixed inset-0 ${overlayZ.offline} flex flex-col items-center justify-center gap-3 bg-background px-6 text-center`}>
      <WifiSlash size={48} weight="duotone" className="text-primary" aria-hidden="true" />
      <p className="font-display text-xl font-bold text-dark">You’re offline</p>
      <p className="max-w-xs text-body text-dark-muted">Check your internet connection. This screen closes by itself when you’re back.</p>
      <button type="button" onClick={() => setOffline(!navigator.onLine)} className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 mt-2 min-h-[44px] rounded-md bg-primary px-6 text-sm font-semibold text-white">Try again</button>
      <button type="button" onClick={() => setOffline(false)} className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] px-4 text-sm font-semibold text-dark-muted">Keep viewing this page</button>
    </div>
  );
}
