-- =============================================================================
-- add_referral_claim_notifications.sql
-- 1. Notifications can be admin-only or addressed to one person, so the
--    "Referral claim to review" alert never reaches a salesperson and the
--    "Referral approved / not approved / Commission paid" alert reaches only
--    the salesperson it is about.
-- 2. sales_action now writes those notifications (realtime is already on for
--    notifications, so both sides see them instantly).
-- 3. claim_review_context(): what an admin needs to see before approving.
-- Run AFTER add_referrals_commissions.sql and add_activity_actor_and_notification_reads.sql.
-- Safe to re-run.
-- =============================================================================
begin;

alter table public.notifications add column if not exists admin_only boolean not null default false;
alter table public.notifications add column if not exists recipient uuid;

-- The alert that used to go to everyone is for admins only.
update public.notifications set admin_only=true where title='Referral request';

-- What each person's bell lists (same columns as before, plus the two rules above).
create or replace view public.my_notifications
with (security_invoker = true) as
select n.id, n.type, n.title, n.body, n.link,
  (r.notification_id is not null) as is_read, n.created_at
from public.notifications n
left join public.notification_reads r on r.notification_id = n.id and r.user_id = auth.uid()
where (n.recipient is null or n.recipient = auth.uid())
  and (not n.admin_only or public.is_admin());
grant select on public.my_notifications to authenticated;

-- Sales can read only what is meant for them (this also keeps realtime from sending them admin alerts).
drop policy if exists "Sales read notifications" on public.notifications;
create policy "Sales read notifications" on public.notifications
  for select using (public.is_sales() and not admin_only and (recipient is null or recipient = auth.uid()));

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


create or replace function public.claim_review_context(p_id uuid) returns jsonb language plpgsql stable security definer
set search_path=public,pg_temp as $$
declare e public.enquiries; c ulaa_credit.credit;
begin
 if public.is_admin() is not true then raise exception 'Admin only'; end if;
 select * into strict e from public.enquiries where id=p_id;
 select * into strict c from ulaa_credit.credit where id=p_id;
 return jsonb_build_object(
  'phone',e.phone,'email',e.email,
  'journey_stage',e.journey_stage,'status',e.status,
  'enquired',e.created_at,
  'total_amount',e.total_amount,'amount_paid',e.amount_paid,
  'origin',c.origin,
  'claimed_at',(select max(v.happened) from ulaa_credit.events v where v.id=p_id and v.action='Claim'),
  'claimant_approved',(select count(*) from ulaa_credit.credit x where x.claimant=c.claimant and x.decision='Approved'),
  'claimant_rejected',(select count(*) from ulaa_credit.credit x where x.claimant=c.claimant and x.decision='Rejected'),
  'same_contact_credited',exists(select from ulaa_credit.matching(e) m join ulaa_credit.credit d on d.id=m.other where d.seller is not null),
  'same_contact_other_bookings',(select count(*) from ulaa_credit.matching(e)),
  'activity',coalesce((select jsonb_agg(jsonb_build_object('action',a.action,'details',a.details,'at',a.created_at) order by a.created_at desc)
     from (select * from public.activity_log where enquiry_id=p_id order by created_at desc limit 8) a),'[]'::jsonb));
end $$;
revoke all on function public.claim_review_context(uuid) from public,anon;
grant execute on function public.claim_review_context(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
