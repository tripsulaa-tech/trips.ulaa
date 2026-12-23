/**
 * Link-safety helper for URLs that come from the database (admin-entered CTA
 * links, map links, social links…).
 *
 * Anything that is not http(s), mailto or tel — most importantly `javascript:`
 * and `data:` — is rejected, so a bad value can never become a clickable
 * script link, even if the CSP were ever loosened.
 */
const SAFE_SCHEME = /^(https?:|mailto:|tel:)/i;

/** Returns the trimmed URL when its scheme is allowed, otherwise `undefined`. */
export function safeHref(value?: string | null): string | undefined {
  const v = value?.trim();
  return v && SAFE_SCHEME.test(v) ? v : undefined;
}

/** An in-app path such as `/trips`. Rejects `//other-site.com`, backslash tricks and any scheme. */
export function safePath(value?: string | null): string | undefined {
  const v = value?.trim();
  return v && /^\/(?![/\\])[^\\\t\r\n]*$/.test(v) ? v : undefined;
}

/** For router links that come from the database: an in-app path, a `#anchor`, or a safe full URL. */
export function safeLink(value?: string | null): string | undefined {
  const v = value?.trim();
  return v?.startsWith('#') ? v : safePath(v) ?? safeHref(v);
}
