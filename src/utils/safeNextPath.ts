/** Where to go after signing in. Only a path on this site is allowed ("/me", "/trips/x"), so a crafted
 *  link like /sign-in?next=https://evil.example can never send someone off-site. */
export function safeNextPath(raw: string | null, fallback = '/me'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback;
  if (raw.startsWith('/sign-in')) return fallback;
  return raw;
}
