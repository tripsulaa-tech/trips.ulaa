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

type CaptchaResult = { token?: string; failure?: string };

async function runCaptcha(): Promise<CaptchaResult> {
  if (!SITE_KEY) return {};
  try {
    await loadScript();
  } catch {
    return { failure: 'script-blocked' };
  }
  return new Promise(resolve => {
    const turnstile = getTurnstile();
    if (!turnstile) return resolve({ failure: 'script-missing' });
    // Inside an open dialog if there is one, so the challenge stays clickable.
    const host = document.activeElement?.closest('dialog, [role="dialog"]') ?? document.body;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647';
    host.appendChild(box);
    let id = '';
    const done = (result: CaptchaResult) => {
      window.clearTimeout(timer);
      if (id) turnstile.remove(id);
      box.remove();
      resolve(result);
    };
    const timer = window.setTimeout(() => done({ failure: 'timeout' }), 60_000);
    id = turnstile.render(box, {
      sitekey: SITE_KEY,
      appearance: 'interaction-only',
      callback: (token: string) => done({ token }),
      'error-callback': (code?: string) => done({ failure: `widget-${code ?? 'error'}` }),
    });
  });
}

/** A fresh single-use token, or `undefined` when CAPTCHA is off or could not run. */
export async function getCaptchaToken(): Promise<string | undefined> {
  return (await runCaptcha()).token;
}

/**
 * Call before a public form insert and send the returned headers with it.
 * The database decides whether a pass is required.
 */
export async function passCaptcha(): Promise<Record<string, string>> {
  const { token, failure } = await runCaptcha();
  if (!token && !failure) return {};
  try {
    // A failure is sent too, so it shows up in the function's logs.
    const { data } = await supabase.functions.invoke('verify-captcha', { body: token ? { token } : { failure } });
    if (data?.pass) return { 'x-captcha-pass': data.pass as string };
  } catch {
    // The insert still runs; the database rejects it if a pass is required.
  }
  return {};
}
