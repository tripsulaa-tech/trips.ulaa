# Customer sign-in (email code): setup and go-live

Status: built, **switched off**. With `VITE_CUSTOMER_LOGIN` unset or `false` there is no Sign in link,
no `/sign-in` or `/me` page, and no customer client is created. Nothing changes for visitors or staff.

## How it works
- A second Supabase client (`src/services/customerSupabase.ts`) stores customer sessions under its own
  browser key (`ulaa-customer-auth`). Staff keep using the existing client, so the two can never see or
  overwrite each other's login, and `AuthContext` never sees (or signs out) a customer.
- `/sign-in`: enter email, receive a code, type it in. The first sign-in creates the account.
- `/me`: shows the signed-in customer's upcoming trips, waitlist spots, past trips (with album links) and
  cancelled bookings, each with payment status and payment history. Data comes from the `my_bookings()`
  database function (`supabase/migration/add_my_bookings.sql`), which finds the person from the login itself
  and returns only rows whose email matches their verified account email. Run that migration once in the
  Supabase SQL Editor before turning customer login on; without it `/me` shows a "couldn't load" message.
  Bookings are matched by email, so a customer must sign in with the email they booked with.
  The page has separate phone and desktop layouts (`src/pages/my-account/MobileView.tsx` and `DesktopView.tsx`),
  lets customers download the trip itinerary PDF and their Travel Card (with their name), and shows the
  personal details they gave our team (read-only; changes go through WhatsApp).
- A customer's login role is the same Postgres role as staff, but every staff permission checks the
  `admins` list (and two-factor for admins), which customers are never on. Step 1 verified this.

## Before turning it on (Supabase dashboard)
Do these in order. Keep sign-ups OFF until the end.

1. **Email templates** (Authentication > Emails > Templates). Edit BOTH "Magic link" and "Confirm sign up" so
   the email shows the code, not only a link. Minimum body: `Your Ulaa sign-in code is {{ .Token }}`.
   Without this, customers get an email with no code to type.
2. **Custom SMTP** (Authentication > Emails > SMTP settings). Supabase's built-in sender is for testing only
   and is heavily limited. Use any email service with a free tier and a verified sender address.
3. **Email code length and expiry** (Authentication > Providers > Email): keep the default length (6) and
   a short expiry. The sign-in page accepts 6 to 10 digits.
4. **Privacy policy and Terms pages** are built in: `/privacy` and `/terms`, linked from the footer and the sign-in
   page. Have the wording reviewed against how you actually handle customer data before collecting accounts.
5. **Allow new users to sign up** (Authentication > Providers > Email): turn ON. This is project wide
   and also applies to the admin login page. Admin access is still gated by the `admins` list and
   two-factor, so a stray sign-up has no staff rights.
6. Set `VITE_CUSTOMER_LOGIN=true` in your hosting environment variables and redeploy.

## Google only (default) or Google plus email code
With `VITE_CUSTOMER_GOOGLE_LOGIN=true`, `/sign-in` shows only **Continue with Google**, so the email steps above
(custom SMTP, edited templates, email rate limits) are not needed for customers. Set `VITE_CUSTOMER_EMAIL_CODE=true`
to bring the emailed code back as a second option; do the email steps first. With Google sign-in off, the email code
stays on automatically so the page is never empty.

Note: the sign-in endpoints on Supabase are project-wide, so email sign-in cannot be blocked at Supabase without also
blocking Google sign-ups and the staff login. The page simply doesn't offer it; accounts are still verified by email.

## Continue with Google
The button appears on `/sign-in` only when both `VITE_CUSTOMER_LOGIN=true` and
`VITE_CUSTOMER_GOOGLE_LOGIN=true`. Set it up in this order, and only then switch the flag on:

1. **Google Cloud Console** > APIs & Services > Credentials > Create credentials > OAuth client ID > Web application.
   - Authorised redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback` (copy the exact value
     from Supabase, Authentication > Providers > Google).
   - OAuth consent screen: set the app name and logo, add your domain, and **publish the app** (move it out of
     "Testing"). In Testing mode only listed test users can sign in.
   - Only the default scopes (email, profile, openid) are used, so Google does not need to review the app.
2. **Supabase** > Authentication > Providers > Google: turn it on and paste the Client ID and Client Secret.
3. **Supabase** > Authentication > URL Configuration:
   - Site URL: your live site (for example `https://www.example.com`).
   - Redirect URLs: add `https://<your-live-site>/sign-in`. For local testing also add `http://localhost:5173/sign-in`.
     The redirect address is always exactly `<site>/sign-in`, with no query string.
4. Set `VITE_CUSTOMER_GOOGLE_LOGIN=true` in your hosting environment variables and redeploy.

How it works: the customer client uses the PKCE flow. Google returns to `/sign-in?code=...`, the client swaps
that code for a session, and the page sends the customer on to where they were headed (kept in
`sessionStorage`, never in the address). A cancelled or failed Google sign-in comes back to `/sign-in` with a
message and the email-code option still available. Google and email-code sign-ins that use the same email
address land on the same account, so the customer's trips follow them either way.

Test: click Continue with Google, pick an account, and land on `/me` with that email. Cancel at the Google
screen and check the message appears. Sign in to `/admin` in another tab and confirm both stay signed in.

## Do NOT turn on Supabase CAPTCHA yet
Supabase's CAPTCHA protection applies to every sign-in on the project, including the admin and sales
login. Those screens do not send a CAPTCHA token yet, so enabling it now would lock staff out.
Add Cloudflare Turnstile to the customer sign-in page and the staff login together, then enable it.
Until then rely on Supabase's built-in per-email and per-IP limits.

## Test checklist
- Sign in at `/sign-in` with a test email. Code arrives, `/me` shows the email, Sign out works.
- In another tab, sign in to `/admin` as staff. Both stay signed in. Signing out of one does not affect the other.
- Wrong code and expired code show a clear message. Resend is disabled for 60 seconds.
- `/sign-in?next=https://example.com` goes to `/me`, never off the site.
- Staff still cannot be reached from the customer session: `/admin` still asks for the staff login.


## My Account extras (profile, saved travellers, referral code, change requests)
Run `supabase/migration/add_customer_profile.sql` once in the Supabase SQL Editor (after `add_my_bookings.sql`).
It adds two tables with no direct access (only the `my_profile`, `save_my_profile` and `request_booking_change`
functions can touch them). Without it `/me` still works; saved items just won't persist.
- Change requests land in `customer_change_requests` and raise an admin notification. They never edit a booking.
- Referral rewards: set `customer_profiles.referral_credits` (rupees) by hand in the dashboard; it shows on the Refer and earn tab.
- The first-visit "Meet My Account" guide shows once per device (`ulaa-account-guide-seen` in localStorage) and only when `VITE_CUSTOMER_LOGIN=true`.
