-- =============================================================================
-- Clears the "Security Definer View" warning on public.sales_enquiries.
-- Run AFTER restrict_sales_enquiry_amounts.sql and sales_view_payments.sql.
-- Safe to re-run. If you ever re-run either of those two, run this again.
--
-- Sales logins are deliberately blocked from public.enquiries, so simply
-- setting security_invoker=true would leave them with no rows. Instead:
--   private.sales_enquiries_base  the existing view (owner's rights, is_sales()
--                                 filter), moved out of the API-exposed schema
--   public.sales_enquiries        security_invoker view over it, same columns
-- Both are simple views, so sales inserts and updates keep working.
-- =============================================================================
begin;

create schema if not exists private;
grant usage on schema private to authenticated;

do $$
begin
  -- Only when the public view is still the definer one.
  if exists (
    select 1 from pg_class c
     where c.oid = to_regclass('public.sales_enquiries')
       and not coalesce('security_invoker=true' = any (c.reloptions), false)
  ) then
    drop view if exists private.sales_enquiries_base;
    alter view public.sales_enquiries rename to sales_enquiries_base;
    alter view public.sales_enquiries_base set schema private;  -- grants move with it
  end if;
end $$;

create or replace view public.sales_enquiries
with (security_invoker = true, security_barrier = true) as
select * from private.sales_enquiries_base;

revoke all on public.sales_enquiries from public, anon, authenticated;
grant select on public.sales_enquiries to authenticated;
grant insert (full_name, phone, email, age, city, trip_id, trip_title, source, message,
              food_preference, package_id, package_name, selected_option_ids)
  on public.sales_enquiries to authenticated;
grant update (full_name, phone, email, age, city, emergency_contact, trip_id, trip_title,
              source, food_preference, package_id, package_name, selected_option_ids,
              status, closed_reason, journey_stage, follow_up_at, follow_up_time,
              last_contact_outcome, last_contact_notes, last_contact_at,
              booking_follow_up_at, booking_follow_up_time, booking_follow_up_type,
              booking_follow_up_notes)
  on public.sales_enquiries to authenticated;

notify pgrst, 'reload schema';
commit;
