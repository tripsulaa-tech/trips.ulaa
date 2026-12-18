-- =============================================================================
-- add_completed_trip_ids.sql
-- Ids of trips that are over (moved to Completed Trips, or ended but not moved
-- yet). The Referral Payouts "Customers" tab uses it to leave them out.
-- Run AFTER add_referrals_commissions.sql. Safe to re-run.
-- =============================================================================
begin;
create or replace function public.completed_trip_ids() returns uuid[]
language sql stable security definer set search_path=public,pg_temp as $$
 select case when public.is_admin() or public.is_sales() then coalesce((
   select array_agg(t.id) from (
     select id from public.completed_trips
     union
     select id from public.upcoming_trips where end_date < (now() at time zone 'Asia/Kolkata')::date
   ) t), '{}'::uuid[]) end
$$;
revoke all on function public.completed_trip_ids() from public, anon;
grant execute on function public.completed_trip_ids() to authenticated;
notify pgrst, 'reload schema';
commit;
