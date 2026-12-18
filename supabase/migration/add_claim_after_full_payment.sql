-- =============================================================================
-- add_claim_after_full_payment.sql
-- A salesperson can ask for referral credit only once the booking is fully
-- paid. Commission is still worked out after the trip (Trip Finance), exactly
-- as before; this only decides WHEN credit can be requested.
--   * sales_action('Claim') refuses until the booking is fully paid.
--   * the earnings view gains `fully_paid` so My Earnings can show/hide the button.
-- Run AFTER add_referral_claim_notifications.sql. Safe to re-run.
-- =============================================================================
begin;

create or replace view ulaa_credit.earnings as
 select c.*,e.full_name,e.trip_id,e.trip_title,e.booking_id,e.group_seq,e.group_size,e.created_at,
 case when c.paid is not null then 'Paid'
 when e.deleted_at is not null or e.cancelled_at is not null or e.booking_state='cancelled' or e.is_no_show or e.booking_status='cancelled'
 or e.journey_stage='not_interested' then 'Excluded'
 when c.seller is null then 'Uncredited'
 when e.amount_paid<=0 or coalesce(e.total_amount,0)<=0 or e.amount_paid-e.refund_amount<e.total_amount then 'Awaiting payment'
 when f.trip is null then 'Awaiting finance'
 when not f.final then 'Estimate'
 when not exists(select from ulaa_credit.roster where seat=e.id and trip=e.trip_id) then 'Outside final roster'
 when f.revenue<=f.costs then 'No profit'
 when e.checked_in_at is null and e.booking_status is distinct from 'completed' then 'Awaiting attendance'
 when round(greatest(0,f.revenue-f.costs)*f.rate/(100.0*f.seats),2)=0 then 'No profit'
 else 'Ready' end as state,
 coalesce(c.paid,case when c.seller is not null and f.trip is not null then
 round(greatest(0,f.revenue-f.costs)*f.rate/(100.0*f.seats),2) end) as amount,
 (e.amount_paid>0 and coalesce(e.total_amount,0)>0 and e.amount_paid-e.refund_amount>=e.total_amount) as fully_paid
 from ulaa_credit.credit c join public.enquiries e using(id) left join ulaa_credit.finance f on e.trip_id=f.trip
 where e.deleted_at is null or c.paid is not null;

create or replace function public.sales_action(p_id uuid,p_action text,p_note text,p_user uuid default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare e public.enquiries; c ulaa_credit.credit; who uuid:=auth.uid(); recipient uuid:=p_user; val numeric; who_name text; tell uuid;
begin
 if (public.is_admin() or public.is_sales()) is not true then raise exception 'Staff only'; end if;
 if coalesce(length(trim(p_note)),0) not between 3 and 500 then raise exception 'Enter evidence, a reason or payment reference'; end if;
 select * into strict e from public.enquiries where id=p_id for update;
 perform pg_advisory_xact_lock(hashtext(e.trip_id::text));
 select * into strict c from ulaa_credit.credit where id=p_id for update;
 if c.paid is not null or e.deleted_at is not null then raise exception 'Locked booking'; end if;
 if p_action='Claim' and public.is_sales() then
  if c.seller is not null or c.decision='Pending' or e.is_no_show or e.journey_stage='not_interested' or e.cancelled_at is not null or e.trip_id is null then raise exception 'Cannot claim this booking'; end if;
  -- Credit is requested once the traveller has paid in full; commission itself is worked out after the trip.
  if not (e.amount_paid>0 and coalesce(e.total_amount,0)>0 and e.amount_paid-e.refund_amount>=e.total_amount) then
   raise exception 'Referral credit can be requested once the booking is fully paid'; end if;
  update ulaa_credit.credit set claimant=who,decision='Pending',claim=p_note where id=p_id;
  -- Only admins are told: admin_only keeps it out of every salesperson's bell.
  select name into who_name from ulaa_credit.team where user_id=who;
  insert into public.notifications(type,title,body,link,admin_only)
  values('referral_claim','Referral claim to review',
   concat(coalesce(who_name,'A salesperson'),' says they brought ',e.full_name,coalesce(' · '||e.trip_title,'')),
   '/admin/referrals?customer='||p_id,true);
  recipient:=who;
 elsif public.is_admin() then
  if p_action='Assign handler' then
   if recipient is not null and not exists(select from ulaa_credit.team where user_id=recipient and enabled) then raise exception 'Inactive handler'; end if;
   update ulaa_credit.credit set handler=recipient where id=p_id;
  elsif p_action='Reject' and c.decision='Pending' then
   recipient:=c.claimant;
   update ulaa_credit.credit set decision='Rejected' where id=p_id;
  elsif p_action='Settle' then
   select amount into val from ulaa_credit.earnings where id=p_id and state='Ready';
   if exists(select from ulaa_credit.matching(e) m join ulaa_credit.credit d on d.id=m.other where d.paid is not null) then raise exception 'Contact already paid on this trip'; end if;
   if coalesce(val,0)<=0 then raise exception 'Commission not payable'; end if;
   recipient:=c.seller;
   update ulaa_credit.credit set paid=val,reference=p_note,settled=now() where id=p_id;
  elsif p_action in ('Approve','Change credit') then
   if p_action='Change credit' and c.decision='Pending' then raise exception 'Approve or reject the pending claim first'; end if;
   if p_action='Approve' then
    if c.decision is distinct from 'Pending' or c.seller is not null then raise exception 'No open claim'; end if;
    recipient:=c.claimant;
   end if;
   if recipient is not null then
    if recipient=who or not exists(select from ulaa_credit.team where user_id=recipient and enabled) then raise exception 'Invalid salesperson'; end if;
    if e.trip_id is null or e.cancelled_at is not null or exists(select from ulaa_credit.matching(e) m join ulaa_credit.credit d on d.id=m.other where d.seller is not null)
     then raise exception 'Check trip, cancellation or existing credit for this contact'; end if;
   end if;
   update ulaa_credit.credit set seller=recipient,decision=case when recipient is null then 'Revoked' when p_action='Approve' then 'Approved' else 'Assigned' end where id=p_id;
  else raise exception 'Invalid action'; end if;
 else raise exception 'Admin approval required'; end if;
 insert into ulaa_credit.events(id,action,target,note) values(p_id,p_action,recipient,p_note);
 -- Tell the salesperson straight away. Only that person sees it (recipient), and the app
 -- pops it up live and refreshes their pages.
 tell:=case when p_action in ('Approve','Reject','Settle') then recipient end;
 if tell is not null and tell is distinct from who then
  insert into public.notifications(type,title,body,link,recipient)
  values('referral_decision',
   case p_action when 'Approve' then 'Referral approved' when 'Reject' then 'Referral not approved' else 'Commission paid' end,
   concat(e.full_name,coalesce(' · '||e.trip_title,''),' · ',p_note),
   '/admin/enquiries/'||p_id,tell);
 end if;
end $$;

notify pgrst, 'reload schema';
commit;
