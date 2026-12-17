-- Apply with the matching application release, after add_sales_role.sql
-- and the existing enquiry pricing, follow-up and contact migrations.
-- Run as the Supabase database owner. No existing enquiry is rewritten.
begin;

-- Keep direct table reads (including Realtime) and writes away from sales.
-- The view below uses its owner's base-table privileges and checks the
-- caller's JWT via is_sales() on reads, inserts and updates.
do $$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.enquiries'::regclass
      and tgname = 'aab0_restrict_sales_enquiry_write' and tgenabled in ('O','A')) then
    raise exception 'The existing sales write guard is required';
  end if;
end $$;

alter table public.enquiries enable row level security;
drop policy if exists "Sales read enquiries" on public.enquiries;
drop policy if exists "Sales update enquiries" on public.enquiries;
drop policy if exists "Sales use restricted enquiry view" on public.enquiries;
create policy "Sales use restricted enquiry view" on public.enquiries
  as restrictive for select to authenticated using (not public.is_sales());

-- Only non-financial timeline events are shared with sales. Payment events
-- and price changes may include exact amounts in free-text details.
drop policy if exists "Sales nonfinancial history" on public.activity_log;
create policy "Sales nonfinancial history" on public.activity_log
  as restrictive for select to authenticated using (
    not public.is_sales() or (
      action in ('Contact outcome recorded','Details updated','Lead closed','Lead reopened',
                 'Checked In','Check-in undone','Completed')
      and coalesce(details, '') !~* '(₹|list price|amount paid|discount|refund|balance due)'
    )
  );

create or replace view public.sales_enquiries with (security_barrier = true, security_invoker = false) as
select id, full_name, age, phone, email, city, emergency_contact, message,
       trip_id, trip_title, status, closed_reason, created_at, updated_at, source,
       is_paid, package_type, cancelled_at, deleted_at, trip_type, departure_date,
       is_no_show, booking_status, balance_due_date, group_id, group_size, group_seq,
       food_preference, has_child_addon, selected_option_ids, package_id, package_name,
       booking_id, journey_stage, booking_state, checked_in_at, follow_up_at, follow_up_time,
       last_contact_outcome, last_contact_notes, last_contact_at, booking_follow_up_at,
       booking_follow_up_time, booking_follow_up_type, booking_follow_up_notes,
       amount_paid > 0 as has_payment,
       amount_paid > 0 and amount_paid < booking_amount as advance_short,
       case when is_paid or booking_status = 'fully_paid' or (total_amount > 0 and amount_paid >= total_amount) then 'paid'
            when amount_paid > 0 then 'partial'
            when coalesce(total_amount, 0) <= 0 then 'not_set'
            else 'unpaid' end as sales_payment_status
from public.enquiries
where public.is_sales() and deleted_at is null
with local check option;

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

-- A change to the trip or package on an unpaid lead must use the same
-- server-side quote as a new lead. Never trust a client-supplied amount.
create or replace function public.reset_sales_quote()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.total_amount := null;
  new.package_type := 'normal';
  return new;
end $$;
drop trigger if exists aac_reset_sales_quote on public.enquiries;
create trigger aac_reset_sales_quote before update of trip_id, package_id on public.enquiries
  for each row when (public.is_sales() and old.amount_paid = 0 and old.booking_id is null
    and (old.trip_id is distinct from new.trip_id or old.package_id is distinct from new.package_id))
  execute function public.reset_sales_quote();
drop trigger if exists aad_apply_sales_quote on public.enquiries;
create trigger aad_apply_sales_quote before update of trip_id, package_id on public.enquiries
  for each row when (public.is_sales() and old.amount_paid = 0 and old.booking_id is null
    and (old.trip_id is distinct from new.trip_id or old.package_id is distinct from new.package_id))
  execute function public.set_enquiry_active_price();

notify pgrst, 'reload schema';
commit;
