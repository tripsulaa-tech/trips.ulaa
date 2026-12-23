import { supabase } from '../services/supabase';

// Cloudflare Turnstile. Does nothing until VITE_TURNSTILE_SITE_KEY is set.
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface Turnstile {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
}
const getTurnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (getTurnstile()) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('CAPTCHA_UNAVAILABLE'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Downloads the CAPTCHA script ahead of time, so submitting doesn't wait for it. */
export function preloadCaptcha(): void {
  if (SITE_KEY) loadScript().catch(() => { /* tried again on submit */ });
}

/** A fresh single-use token, or `undefined` when CAPTCHA is off or could not run. */
export async function getCaptchaToken(): Promise<string | undefined> {
  if (!SITE_KEY) return undefined;
  try {
    await loadScript();
  } catch {
    return undefined;
  }
  return new Promise(resolve => {
    const turnstile = getTurnstile();
    if (!turnstile) return resolve(undefined);
    // Inside an open dialog if there is one, so the challenge stays clickable.
    const host = document.activeElement?.closest('dialog, [role="dialog"]') ?? document.body;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647';
    host.appendChild(box);
    let id = '';
    const done = (token?: string) => {
      window.clearTimeout(timer);
      if (id) turnstile.remove(id);
      box.remove();
      resolve(token);
    };
    const timer = window.setTimeout(() => done(), 60_000);
    id = turnstile.render(box, {
      sitekey: SITE_KEY,
      appearance: 'interaction-only',
      callback: (token: string) => done(token),
      'error-callback': () => done(),
    });
  });
}

/** Call before a public form insert. The database decides whether a pass is required. */
export async function passCaptcha(): Promise<void> {
  const token = await getCaptchaToken();
  if (!token) return;
  try {
    await supabase.functions.invoke('verify-captcha', { body: { token } });
  } catch {
    // The insert still runs; the database rejects it if a pass is required.
  }
}
