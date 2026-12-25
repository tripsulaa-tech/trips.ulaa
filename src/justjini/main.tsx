import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import '../styles/globals.css'
import './justjini.css'
import '../utils/recoverStaleBuild'
import JustJiniApp from './JustJiniApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <JustJiniApp />
    <Analytics />
  </StrictMode>,
)

// Just Jini is its own installable app, separate from the public "Ulaa" site
// and from "Ulaa Admin". It is served by its own static justjini.html (see
// vite.config.ts + vercel.json rewrites) with the Just Jini manifest and icons
// baked in, because iOS's "Add to Home Screen" only trusts the PWA metadata
// the server returned for that URL. The manifest's `scope` is /justjini, so the
// installed app stays inside this section.
//
// The shared service worker (public/sw.js, scope "/") is reused: Chrome needs
// an active, controlling service worker before it offers "Install app", and
// useVersionCheck relies on it to detect new deployments.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('Service worker registration failed:', err)
    })
  })
}

// Block browser pinch-zoom so the app behaves like an installed app.
// iOS Safari ignores user-scalable=no, so cancel its gesture events too.
;['gesturestart', 'gesturechange', 'gestureend'].forEach((type) => {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false })
})
