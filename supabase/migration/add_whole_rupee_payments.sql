-- =============================================================================
-- add_whole_rupee_payments.sql
-- Payments a salesperson records are whole rupees. (The one exception: paying
-- the exact remaining balance when that balance itself has paise from older
-- data, so a booking can always be closed out.)
-- Run AFTER add_referrals_commissions.sql. Safe to re-run.
-- =============================================================================
begin;

create or replace function public.sales_collect_payment(p_id uuid,p_amount numeric,p_method text,p_utr text,p_request uuid,p_invoice uuid default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare e public.enquiries; receipt uuid; full_paid boolean; overdue boolean; ref text; kind text;
begin
 if public.is_sales() is not true or p_request is null then raise exception 'Active sales login required'; end if;
 select * into strict e from public.enquiries where id=p_id for update;
 if exists(select from ulaa_credit.collections where request=p_request and collector=auth.uid()) then return; end if;
 if e.journey_stage='new_enquiry' and e.amount_paid=0 then raise exception 'Record first contact before taking payment'; end if;
 if e.deleted_at is not null or e.cancelled_at is not null or e.booking_state='cancelled' or e.is_no_show
 or e.booking_status in ('cancelled','completed') or e.journey_stage='not_interested' or e.refund_amount>0
 or (e.status='closed' and e.amount_paid=0) then raise exception 'Booking closed or adjusted. Contact admin'; end if;
 if p_amount is null or p_amount<=0 or (p_amount<>round(p_amount,0) and p_amount<>coalesce(e.total_amount,0)-e.amount_paid) or p_amount>coalesce(e.total_amount,0)-e.amount_paid
 or p_method is null or p_method not in ('UPI','Bank','Cash','Other') then raise exception 'Check payment method and outstanding amount'; end if;
 if p_method<>'Cash' then
   ref:=upper(regexp_replace(p_utr,'[[:space:]]','','g'));
   if coalesce(length(ref),0) not between 3 and 100 then raise exception 'Enter a transaction reference'; end if;
   perform pg_advisory_xact_lock(hashtext(ref));
   if exists(select from public.payments where upper(regexp_replace(utr_number,'[[:space:]]','','g'))=ref and status='paid' and payment_type<>'refund' and
    (enquiry_id=p_id or e.group_id is null or not exists(select from public.enquiries x where x.id=enquiry_id and x.group_id=e.group_id and x.trip_id=e.trip_id))) then raise exception 'Reference already recorded. Ask admin to check'; end if;
 end if;
 full_paid:=e.amount_paid+p_amount=e.total_amount;
 overdue:=coalesce(e.balance_due_date<(now() at time zone 'Asia/Kolkata')::date,false);
 kind:=case when full_paid and e.amount_paid=0 then 'full_payment' when full_paid then 'balance'
 when e.amount_paid=0 then 'advance' else 'installment' end;
 perform set_config('ulaa.receipt',p_id::text,true);
 if p_invoice is null then
  if exists(select from public.payments where enquiry_id=p_id and status='pending') then raise exception 'Select the open invoice or contact admin'; end if;
  insert into public.payments(enquiry_id,amount,payment_type,payment_method,utr_number,status)
  values(p_id,p_amount,kind,p_method,ref,'paid') returning id into receipt;
 else
  update public.payments set status='paid',paid_at=now(),payment_method=p_method,utr_number=ref
  where id=p_invoice and enquiry_id=p_id and status='pending' and payment_type<>'refund' and amount=p_amount returning id into receipt;
  if not found then raise exception 'Invoice is no longer open or amount differs'; end if;
 end if;
 update ulaa_credit.collections set request=p_request where payment=receipt;
 if not found then raise exception 'Collector missing'; end if;
 update public.enquiries set is_paid=full_paid,status=case when full_paid then 'closed' else 'contacted' end,
 booking_status=case when full_paid then 'fully_paid' when overdue and booking_amount>0 and amount_paid>=booking_amount then 'balance_pending' else 'booking_confirmed' end,
 journey_stage=case when checked_in_at is not null then 'checked_in' when full_paid then 'fully_paid' when overdue then 'balance_pending'
 when booking_amount>0 and amount_paid>=booking_amount then 'confirmed' else 'advance_paid' end,
 follow_up_at=case when not full_paid and not overdue and (booking_amount=0 or amount_paid<booking_amount) then follow_up_at end,
 follow_up_time=case when not full_paid and not overdue and (booking_amount=0 or amount_paid<booking_amount) then follow_up_time end,
 booking_follow_up_at=case when full_paid and booking_follow_up_type='balance_payment' then null else booking_follow_up_at end,
 booking_follow_up_time=case when full_paid and booking_follow_up_type='balance_payment' then null else booking_follow_up_time end,
 booking_follow_up_notes=case when full_paid and booking_follow_up_type='balance_payment' then null else booking_follow_up_notes end,
 booking_follow_up_type=case when full_paid and booking_follow_up_type='balance_payment' then null else booking_follow_up_type end
 where id=p_id and amount_paid=e.amount_paid+p_amount;
 if not found then raise exception 'Payment ledger differs from booking. Ask admin to reconcile'; end if;
 perform set_config('ulaa.receipt','',true);
 insert into public.activity_log(enquiry_id,action,details) values(p_id,'Sales payment received',concat(p_method,' · ',auth.uid(),' · ',receipt));
end $$;

notify pgrst, 'reload schema';
commit;
