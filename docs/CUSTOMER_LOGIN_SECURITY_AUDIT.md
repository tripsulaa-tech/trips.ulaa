# Customer login: step 1, database permission audit

Date: 19 Dec 2026. Scope: `supabase/schema.sql` and all 136 files in `supabase/migration/`.
Limit: this is a review of the SQL files. It cannot see your live database, so the
queries in `audit_customer_login_readiness.sql` must be run there to confirm.

## Why this matters
Today only staff can sign in, so the role `authenticated` effectively means "staff".
When customers can sign up, `authenticated` means "anyone". Anything that trusts
"signed in" instead of "on the admins list" becomes public.

## What is already done well
- `public.admins` allowlist plus `is_admin()` / `is_sales()` / `is_staff()`; admin access also needs two-factor (AAL2).
- Table policies in `schema.sql` all use `is_admin()` or are plain public reads of published content.
- `add_admin_allowlist_and_hardening.sql` rewrote old "any signed-in user" policies, and `add_sales_role.sql` swept again.
- Internal functions (ID/invoice counters, triggers, cron jobs) have EXECUTE revoked from public roles.
- Public enquiry/waitlist inserts are clamped by triggers and rate limited per email/phone.
- The image Worker only accepts uploads from `is_admin()`, so customers cannot upload.

## Findings

| # | Finding | Risk once customers can sign in | Fix |
|---|---|---|---|
| 1 | `add_enquiry_hard_delete_cascade.sql` defines `delete_enquiry_cascade()` with an `auth.role() = 'authenticated'` check, and is marked "safe to re-run". | If re-run after the hardening, any customer could delete any enquiry and its payments. | `harden_before_customer_login.sql` (step 1) |
| 2 | `add_public_insert_privilege_guard.sql` clamps public inserts only when `auth.role() <> 'authenticated'`. | If that version is live, a logged-in customer skips the clamp: they could insert an enquiry marked paid, skip the seat limit, or fake a waitlist conversion. | same script (step 2) |
| 3 | Seven migration files create `auth.role() = 'authenticated'` policies on eight tables: activity_log, creator_collaborations, creator_collab_brands, creator_rate_calculations, invoice_generator_invoices, travel_card_settings, trip_finance_snapshots, trip_leaders. | Safe only if the later sweep ran after each. Any future file in this style reopens it. | same script (step 3), run again after each new migration |
| 4 | The three counter tables (`booking_id_sequences`, `invoice_number_sequences`, `invoice_generator_number_sequences`) have no RLS statement in the files. | An event trigger is meant to switch RLS on for new tables, but this is unconfirmed. | audit block 1 |
| 5 | The hardening migration copied every login that existed at the time into `admins`. | Any stray old account is staff. | audit block 9 |
| 6 | Sign-ups are meant to be OFF in Supabase Auth (the hardening migration says so). | Turning them on is project-wide, for the admin login too. | settings below |
| 7 | The mini-game functions (Find My Twin, Stowaway, Yaaru Avan, Truth or Dare) are executable by anonymous visitors. | None new: customers can do nothing visitors cannot. | none; audit block 4 lists them |

No finding shows a table that customers could read today. Customers will have **no** access to `enquiries` or `payments` until we add the safe `my_bookings()` function in step 3.

## Do this, in order
1. Run each block of `audit_customer_login_readiness.sql` in Supabase > SQL Editor and keep the output.
2. Run `harden_before_customer_login.sql` once. Then re-run audit blocks 2 and 5: both must return no rows.
3. Block 9: delete any `admins` row that is not one of your own staff.
4. Only then change Auth settings (Supabase > Authentication):
   - allow new sign-ups (only after steps 1 to 3)
   - CAPTCHA: do NOT enable Supabase CAPTCHA yet. It applies to the admin login too, which has no CAPTCHA token, so it would lock staff out. Add Cloudflare Turnstile to both logins first (see docs/CUSTOMER_LOGIN_SETUP.md)
   - set up custom SMTP so code emails are not limited to the built-in sender
   - confirm the Site URL and redirect URLs
5. From now on: run `harden_before_customer_login.sql` after every new migration, and write new policies with `is_admin()` / `is_staff()`, never `auth.role()`.
