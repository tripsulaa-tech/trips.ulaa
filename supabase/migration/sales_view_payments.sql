-- Apply AFTER restrict_sales_enquiry_amounts.sql. Safe to re-run.
-- Lets a sales login SEE payment details the way admin does (amounts, balance,
-- discount, refund, payment history, full timeline). It does NOT let sales
-- write money: recording a payment still goes through sales_collect_payment
-- (the referral collection flow), and price/refund/cancel stay admin-only.
begin;

-- 1. Money columns on the view sales reads. New columns must go at the end.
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
            else 'unpaid' end as sales_payment_status,
       total_amount, amount_paid, booking_amount, discount_amount, discount_reason,
       refund_amount, third_party_charges, suggested_refund_amount
from public.enquiries
where public.is_sales() and deleted_at is null
with local check option;

-- 2. Read-only access to the payment ledger.
alter table public.payments enable row level security;
drop policy if exists "Sales read payments" on public.payments;
create policy "Sales read payments" on public.payments for select to authenticated using (public.is_sales());
grant select on public.payments to authenticated;

-- 3. Full timeline (payment events and amounts included).
drop policy if exists "Sales nonfinancial history" on public.activity_log;

notify pgrst, 'reload schema';
commit;
