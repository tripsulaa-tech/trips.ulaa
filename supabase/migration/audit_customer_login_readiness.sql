-- =============================================================================
-- audit_customer_login_readiness.sql   (READ-ONLY: changes nothing)
-- =============================================================================
-- Run in Supabase -> SQL Editor BEFORE turning on customer sign-ups.
-- Once sign-ups are open, every customer is a Postgres role `authenticated`,
-- the same role your admins and salespeople use. So anything that trusts
-- "is signed in" instead of "is on the admins list" would be open to customers.
--
-- Run each numbered block on its own and look at the rows it returns.
-- "Expect" says what a safe database returns.
-- =============================================================================


-- 1. Tables with row-level security OFF.
--    Expect: no rows. (Any table listed here is open to every signed-in user.)
select c.relname as table_without_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
order by 1;


-- 2. Policies that treat "any signed-in user" as admin (auth.role() = 'authenticated').
--    Expect: no rows.
select schemaname, tablename, policyname, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
  and (coalesce(qual, '') ~ 'auth\.role\(\)' or coalesce(with_check, '') ~ 'auth\.role\(\)')
order by 1, 2, 3;


-- 3. Write policies that do not check who the caller is.
--    Expect only: enquiries "Public insert enquiries" and waitlist "Public insert waitlist"
--    (both are guarded by the aaa_/aab_ triggers, see block 6), plus the public game tables if any.
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  and coalesce(qual, '') !~* '(is_admin|is_staff|is_sales|auth\.uid)\s*\('
  and coalesce(with_check, '') !~* '(is_admin|is_staff|is_sales|auth\.uid)\s*\('
order by 1, 2;


-- 4. Functions any signed-in user can run that never check who is calling.
--    "is_game" rows are the public mini-game functions: anonymous visitors can already run
--    them, so customers gain nothing. Everything else needs a look. Expect: nothing sensitive
--    (no function that reads or changes enquiries, payments, trips, referrals or users).
select p.oid::regprocedure                                   as function,
       p.proname ~ '^(_?ft_|_?sw_|_?ya_|ftwin_|stowaway_|yaaru_avan_|tod_)' as is_game,
       has_function_privilege('anon', p.oid, 'execute')       as anon_can_run,
       has_function_privilege('authenticated', p.oid, 'execute') as signed_in_can_run
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef
  and p.prorettype not in ('trigger'::regtype, 'event_trigger'::regtype)
  and has_function_privilege('authenticated', p.oid, 'execute')
  and pg_get_functiondef(p.oid) !~* '(is_admin|is_staff|is_sales|auth\.uid)\s*\('
order by is_game, 1;


-- 5. Any function whose body still trusts auth.role().
--    Expect: no rows. (An old version of delete_enquiry_cascade() did, which would let
--    any customer delete any enquiry.)
select p.oid::regprocedure as function_using_auth_role
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prokind = 'f'
  and pg_get_functiondef(p.oid) ~* 'auth\.role\(\)';


-- 6. The insert guards that stop outsiders from marking an enquiry as paid, skipping the
--    seat limit, etc. Expect: 2 trigger rows, and both functions show uses_is_staff = true
--    and uses_auth_role = false.
select t.tgrelid::regclass as on_table, t.tgname as trigger_name
from pg_trigger t
where not t.tgisinternal
  and t.tgname in ('aaa_sanitize_public_enquiry_insert', 'aaa_sanitize_public_waitlist_insert');

select p.proname,
       pg_get_functiondef(p.oid) ~* 'is_staff\(\)'    as uses_is_staff,
       pg_get_functiondef(p.oid) ~* 'auth\.role\(\)'  as uses_auth_role
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('aaa_sanitize_public_enquiry_insert', 'aaa_sanitize_public_waitlist_insert',
                    'delete_enquiry_cascade');


-- 7. Views. A view runs with its owner's rights and skips row-level security unless it is
--    security_invoker. Expect: no rows, or only views you know are safe to expose.
select c.relname as view, c.reloptions
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('v', 'm')
  and not coalesce('security_invoker=true' = any (c.reloptions), false);


-- 8. Tables streamed live to browsers (Supabase Realtime). Row-level security still applies
--    to them. Expect: only tables you meant to broadcast.
select schemaname, tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1, 2;


-- 9. Who counts as staff. Expect: only your own admins and salespeople.
--    (The hardening migration copied EVERY existing login into this list, so check it.)
select a.user_id, u.email, a.role, a.created_at
from public.admins a
join auth.users u on u.id = a.user_id
order by a.created_at;


-- 10. Logins that are NOT staff (today this is probably 0; after sign-ups open these are customers).
select count(*) filter (where a.user_id is null) as non_staff_logins,
       count(*)                                  as all_logins
from auth.users u
left join public.admins a on a.user_id = u.id;
