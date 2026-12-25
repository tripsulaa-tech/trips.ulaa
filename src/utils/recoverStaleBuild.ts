/**
 * After a deploy, a tab still running the old build asks for page files that no longer exist,
 * which left a white page. Vite reports that as `vite:preloadError`; reloading picks up the new
 * build (sign-in is kept). At most once per 30 seconds, so a real fault can't cause a reload loop.
 */
const KEY = 'ulaa:stale-build-reload';

window.addEventListener('vite:preloadError', event => {
  if (!navigator.onLine) return;
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 30_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return; // No storage means no loop guard, so leave the error alone.
  }
  event.preventDefault();
  window.location.reload();
});
