-- Read-only. Changes nothing. Every row returned is something to look at.
select 'push policy without staff check' as problem, policyname::text as item
  from pg_policies
 where schemaname = 'public' and tablename = 'push_subscriptions'
   and coalesce(with_check, '') !~ 'is_staff'
union all
select 'non-staff push device', s.admin_id::text
  from public.push_subscriptions s
 where not exists (select 1 from public.admins a where a.user_id = s.admin_id)
union all
select 'staff-only function open to visitors', p.oid::regprocedure::text
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('rename_upcoming_trip_slug', 'rename_completed_trip_slug',
                     'next_invoice_number', 'next_booking_id', 'notify_due_follow_ups',
                     'next_invoice_generator_number', 'user_id_by_email', 'grant_captcha_pass')
   and has_function_privilege('anon', p.oid, 'execute')
 order by 1, 2;
