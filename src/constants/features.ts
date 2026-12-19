/**
 * Customer sign-in (email code) is built but ships switched OFF. Nothing about it is visible or
 * reachable until the build has VITE_CUSTOMER_LOGIN=true, which should only be set once Supabase
 * sign-ups, email sending and CAPTCHA are configured (see docs/CUSTOMER_LOGIN_SETUP.md).
 */
export const CUSTOMER_LOGIN_ENABLED = import.meta.env.VITE_CUSTOMER_LOGIN === 'true';

/**
 * "Continue with Google" on the customer sign-in page. Only shown when customer login is on AND
 * VITE_CUSTOMER_GOOGLE_LOGIN=true, which should only be set once the Google provider is enabled in
 * Supabase (see docs/CUSTOMER_LOGIN_SETUP.md). Otherwise the button would lead to an error page.
 */
export const CUSTOMER_GOOGLE_LOGIN_ENABLED =
  CUSTOMER_LOGIN_ENABLED && import.meta.env.VITE_CUSTOMER_GOOGLE_LOGIN === 'true';

/**
 * The emailed sign-in code. When Google sign-in is on, customers use Google only, unless
 * VITE_CUSTOMER_EMAIL_CODE=true brings the email code back as a second option. When Google sign-in is
 * off, the email code stays on so the sign-in page is never empty.
 */
export const CUSTOMER_EMAIL_CODE_ENABLED =
  CUSTOMER_LOGIN_ENABLED &&
  (!CUSTOMER_GOOGLE_LOGIN_ENABLED || import.meta.env.VITE_CUSTOMER_EMAIL_CODE === 'true');
