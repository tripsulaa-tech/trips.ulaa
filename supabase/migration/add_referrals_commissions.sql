-- Apply after restrict_sales_enquiry_amounts.sql and the salespeople migrations.
begin;
create schema if not exists ulaa_credit;
revoke all on schema ulaa_credit from public,anon,authenticated;
alter table public.salespeople add column if not exists referral_code text unique not null
 default ('ULAA-'||upper(left(replace(gen_random_uuid()::text,'-',''),10)));
alter table public.enquiries add column if not exists referral_code text;
alter table public.waitlist add column if not exists referral_code text;
create table if not exists ulaa_credit.credit(
 id uuid primary key references public.enquiries(id) on delete cascade,
 creator uuid, handler uuid, seller uuid, claimant uuid, claim text, decision text,
 origin text default 'Direct', paid numeric, reference text, settled timestamptz,
 check(paid is null or paid>0));
insert into ulaa_credit.credit(id) select id from public.enquiries on conflict do nothing;
create table if not exists ulaa_credit.events(
 id uuid, actor uuid default auth.uid(), action text, target uuid, note text, happened timestamptz default now());
create index if not exists credit_events_id on ulaa_credit.events(id);
create table if not exists ulaa_credit.finance(
 trip uuid primary key, revenue numeric not null, costs numeric not null, seats integer not null,
 rate integer not null, final boolean not null, publisher uuid, published timestamptz default now());
create table if not exists ulaa_credit.roster(
 trip uuid, seat uuid, primary key(trip,seat));
create table if not exists ulaa_credit.collections(
 payment uuid primary key, collector uuid, request uuid unique, collected timestamptz default now());
create or replace view ulaa_credit.team as
 select s.user_id,s.name,s.referral_code, (s.active and s.onboarded_at is not null and
 exists(select from public.admins a where a.user_id=s.user_id and a.role='sales')) enabled
 from public.salespeople s;

create or replace function ulaa_credit.matching(e public.enquiries)
returns table(other uuid) language sql stable set search_path=public,pg_temp as $$
 select x.id from public.enquiries x where x.trip_id=e.trip_id and x.id<>e.id
 and ((x.deleted_at is null and x.cancelled_at is null) or exists(select from ulaa_credit.credit where id=x.id and paid is not null))
 and not(coalesce(x.group_id=e.group_id,false) and x.group_seq<>e.group_seq)
 and ((length(regexp_replace(e.phone,'[^0-9]','','g'))>=7 and
 right(regexp_replace(x.phone,'[^0-9]','','g'),10)=right(regexp_replace(e.phone,'[^0-9]','','g'),10))
 or (lower(trim(e.email)) not in ('','not-provided@ulaa.local') and lower(trim(x.email))=lower(trim(e.email))))
$$;

create or replace function ulaa_credit.capture() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
declare who uuid; staff boolean:=exists(select from public.admins where user_id=auth.uid());
begin
 if tg_when='BEFORE' then
   new.referral_code:=case when not staff then nullif(upper(trim(new.referral_code)),'') end;
   if new.referral_code is not null and not exists(select from ulaa_credit.team where enabled and referral_code=new.referral_code)
    then raise exception 'Invalid or inactive referral code'; end if;
   return new;
 end if;
 perform pg_advisory_xact_lock(hashtext(new.trip_id::text));
 select user_id into who from ulaa_credit.team where enabled and referral_code=new.referral_code;
 if who is not null and exists(select from ulaa_credit.matching(new)) then who:=null; end if;
 insert into ulaa_credit.credit(id,creator,handler,seller,origin) values(new.id,auth.uid(),
 case when staff then auth.uid() end,who,case when who is not null then 'Referral'
 when new.referral_code is not null then 'Duplicate withheld' when staff then 'Staff' else 'Direct' end);
 if new.referral_code is not null then
 insert into ulaa_credit.events(id,action,target,note) values(new.id,'Code submitted',who,new.referral_code);
 end if;
 return new;
end $$;
drop trigger if exists validate_ref on public.enquiries;
create trigger validate_ref before insert on public.enquiries for each row execute function ulaa_credit.capture();
drop trigger if exists validate_ref on public.waitlist;
create trigger validate_ref before insert on public.waitlist for each row execute function ulaa_credit.capture();
drop trigger if exists capture_ref on public.enquiries;
create trigger capture_ref after insert on public.enquiries for each row execute function ulaa_credit.capture();

create or replace function ulaa_credit.convert_waitlist() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
declare who uuid; seat uuid; e public.enquiries;
begin
 if new.referral_code is distinct from old.referral_code then raise exception 'Original code is locked'; end if;
 if old.referral_code is null then return new; end if;
 if public.is_admin() is not true then
   if new.converted_enquiry_id is distinct from old.converted_enquiry_id or
   to_jsonb(new)->'converted_enquiry_ids' is distinct from to_jsonb(old)->'converted_enquiry_ids'
   then raise exception 'Admin conversion required'; end if;
   return new;
 end if;
 select user_id into who from ulaa_credit.team where enabled and referral_code=old.referral_code;
 if who is null then return new; end if;
 perform pg_advisory_xact_lock(hashtext(old.trip_id::text));
 for seat in select value::uuid from jsonb_array_elements_text(coalesce(nullif(to_jsonb(new)->'converted_enquiry_ids','null'), '[]'))
 union select new.converted_enquiry_id loop
   select * into e from public.enquiries where id=seat and trip_id=old.trip_id;
   if found and not exists(select from ulaa_credit.matching(e) m join ulaa_credit.credit d on d.id=m.other
      where d.origin<>'Waitlist' or d.seller is distinct from who) then
    update ulaa_credit.credit set seller=who,origin='Waitlist' where id=seat and seller is null and decision is null and paid is null;
    if found then insert into ulaa_credit.events(id,action,target,note) values(seat,'Waitlist',who,old.referral_code); end if;
   end if;
 end loop;
 return new;
end $$;
drop trigger if exists convert_ref on public.waitlist;
create trigger convert_ref before update on public.waitlist for each row execute function ulaa_credit.convert_waitlist();

create or replace function ulaa_credit.lock_credit() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
begin
 if tg_op='DELETE' then
   if exists(select from ulaa_credit.credit where id=old.id and paid is not null) then raise exception 'Settled booking'; end if;
   return old;
 end if;
 if new.referral_code is distinct from old.referral_code then raise exception 'Original code is locked'; end if;
 if public.is_sales() and (new.phone is distinct from old.phone or new.email is distinct from old.email or new.full_name is distinct from old.full_name)
 and exists(select from ulaa_credit.credit where id=old.id and (seller is not null or decision='Pending')) then
 raise exception 'Ask an admin to correct contact details on a referral'; end if;
 if new.trip_id is distinct from old.trip_id or new.group_id is distinct from old.group_id or new.group_seq<>old.group_seq then
   if exists(select from ulaa_credit.credit where id=old.id and (seller is not null or decision='Pending' or paid is not null)) then
    raise exception 'Resolve the referral before moving this booking'; end if;
 end if;
 return new;
end $$;
drop trigger if exists lock_credit on public.enquiries;
create trigger lock_credit before update or delete on public.enquiries for each row execute function ulaa_credit.lock_credit();

create or replace function public.publish_sales_finance(p_trip uuid,p_revenue numeric,p_costs numeric,p_seats int,p_final boolean)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare kind text; ends date;
begin
 if public.is_admin() is not true then raise exception 'Admin only'; end if;
 perform pg_advisory_xact_lock(hashtext(p_trip::text));
 select trip_type,end_date into kind,ends from public.upcoming_trips where id=p_trip;
 if not found then select trip_type,trip_date into kind,ends from public.completed_trips where id=p_trip; end if;
 if kind is null or ends is null then raise exception 'Set trip type and dates first'; end if;
 if p_final and ends>=(now() at time zone 'Asia/Kolkata')::date then raise exception 'Finalise after the trip ends'; end if;
 if p_seats<=0 or p_seats<>(select count(*) from public.enquiries where trip_id=p_trip and amount_paid>0 and cancelled_at is null and deleted_at is null)
 or p_costs<0 or p_revenue<0 then raise exception 'Check bookings and refresh Trip Finance'; end if;
 insert into ulaa_credit.finance values(p_trip,p_revenue,p_costs,p_seats,case when kind='international' then 15 else 30 end,p_final,auth.uid(),now())
 on conflict(trip) do update set revenue=p_revenue,costs=p_costs,seats=p_seats,rate=excluded.rate,final=p_final,publisher=auth.uid(),published=now()
 where not ulaa_credit.finance.final;
 if not found then raise exception 'Finance already finalised'; end if;
 if p_final then
   insert into ulaa_credit.roster(trip,seat)
   select p_trip,id from public.enquiries where trip_id=p_trip and amount_paid>0 and cancelled_at is null and deleted_at is null;
   if (select count(*) from ulaa_credit.roster where trip=p_trip)<>p_seats then raise exception 'Bookings changed. Reload Trip Finance'; end if;
 end if;
 insert into ulaa_credit.events(id,action,note) values(p_trip,case when p_final then 'Finalised' else 'Published' end,
 concat(p_revenue,' revenue / ',p_costs,' costs / ',p_seats,' seats'));
end $$;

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
 round(greatest(0,f.revenue-f.costs)*f.rate/(100.0*f.seats),2) end) as amount
 from ulaa_credit.credit c join public.enquiries e using(id) left join ulaa_credit.finance f on e.trip_id=f.trip
 where e.deleted_at is null or c.paid is not null;

create or replace function public.sales_action(p_id uuid,p_action text,p_note text,p_user uuid default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare e public.enquiries; c ulaa_credit.credit; who uuid:=auth.uid(); recipient uuid:=p_user; val numeric;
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
  insert into public.notifications(type,title,body,link) values('enquiry','Referral request','Admin review needed','/admin/referrals?customer='||p_id);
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
end $$;

create or replace function ulaa_credit.collector() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
begin
 if new.status='paid' and (tg_op='INSERT' or old.status='pending') then
 insert into ulaa_credit.collections(payment,collector) values(new.id,auth.uid()) on conflict do nothing;
 end if;
 return new;
end $$;
drop trigger if exists receipt_collector on public.payments;
create trigger receipt_collector after insert or update on public.payments for each row execute function ulaa_credit.collector();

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
 if p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2) or p_amount>coalesce(e.total_amount,0)-e.amount_paid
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

-- Keep the installed write restrictions. Only the definer running the receipt transaction
-- may permit the existing payment sync trigger to move this specific booking.
do $$
declare d text:=pg_get_functiondef('public.aab0_restrict_sales_enquiry_write()'::regprocedure);
begin
 if position('ulaa.receipt' in d)=0 then
  if position('if not public.is_sales() then' in d)=0 then raise exception 'Review existing sales guard'; end if;
  execute replace(d,'if not public.is_sales() then',$guard$
  if tg_op='UPDATE' and current_setting('ulaa.receipt',true)=old.id::text
   and current_user=pg_get_userbyid((select proowner from pg_proc where oid='public.sales_collect_payment(uuid,numeric,text,text,uuid,uuid)'::regprocedure))
   then return new; end if;
  if not public.is_sales() then$guard$);
 end if;
end $$;

create or replace function public.customer_account(p_id uuid) returns jsonb language plpgsql security definer
set search_path=public,pg_temp as $$
begin
 if (public.is_admin() or public.is_sales()) is not true then raise exception 'Staff only'; end if;
 return (select jsonb_build_object('total_amount',e.total_amount,'amount_paid',e.amount_paid,'booking_amount',e.booking_amount,
 'discount_amount',e.discount_amount,'refund_amount',e.refund_amount,'booking_id',e.booking_id,
 'seller',case when public.is_admin() or c.seller=auth.uid() then t.name when c.seller is not null then 'Another salesperson' end,
 'claim_pending',coalesce(c.decision='Pending',false),
 'handler',coalesce(h.name,case when c.handler is not null then 'Admin' end),'payments',coalesce((select jsonb_agg((to_jsonb(p)-'notes')||jsonb_build_object('collector',coalesce(s.name,
 case when a.collector is not null then 'Admin' end)) order by p.paid_at desc)
 from public.payments p left join ulaa_credit.collections a on a.payment=p.id left join ulaa_credit.team s on s.user_id=a.collector where p.enquiry_id=p_id),'[]'))
 from public.enquiries e join ulaa_credit.credit c using(id) left join ulaa_credit.team t on t.user_id=c.seller
 left join ulaa_credit.team h on h.user_id=c.handler where e.id=p_id and e.deleted_at is null);
end $$;

create or replace function public.my_referral_code() returns text language sql stable security definer
set search_path=public,pg_temp as $$
 select referral_code from ulaa_credit.team where user_id=auth.uid() and enabled and public.is_sales()
$$;
revoke all on function public.my_referral_code() from public,anon;
grant execute on function public.my_referral_code() to authenticated;

create or replace function public.sales_hub() returns jsonb language plpgsql security definer
set search_path=public,pg_temp as $$
declare adm boolean:=coalesce(public.is_admin(),false); me uuid:=auth.uid();
begin
 if not adm and public.is_sales() is not true then raise exception 'Staff only'; end if;
 return jsonb_build_object('admin',adm,'me',me,
 'team',coalesce((select jsonb_agg(t order by name) from ulaa_credit.team t where adm or t.user_id=me),'[]'),
 'trips',coalesce((select jsonb_agg(jsonb_build_object('title',title,'slug',slug,'date',start_date) order by start_date)
 from public.upcoming_trips where status in ('published','coming_soon') and end_date>=current_date),'[]'),
 'rows',coalesce((select jsonb_agg((case when adm then to_jsonb(r) else
    (to_jsonb(r)-array['creator','handler','seller','claimant','claim','decision','reference','settled','paid','amount','state']) ||
    jsonb_build_object('handler',case when r.handler=me then me end,'seller',case when r.seller=me then me end,
      'state',case when r.seller=me then r.state when r.seller is not null then 'Other referral' else 'Uncredited' end,
      'claimant',case when r.claimant=me then me end,'claim',case when r.claimant=me then r.claim end,
      'decision',case when r.claimant=me then r.decision end,'paid',case when r.seller=me then r.paid end,
      'reference',case when r.seller=me then r.reference end,'settled',case when r.seller=me then r.settled end,
      'amount',case when r.seller=me then r.amount end) end)||
   jsonb_build_object('finance',to_jsonb(f)-'publisher','events',
 (select jsonb_agg(v order by happened desc) from ulaa_credit.events v where v.id=r.id and (adm or v.actor=me or v.target=me)))
 order by r.created_at desc)
 from ulaa_credit.earnings r left join ulaa_credit.finance f on r.trip_id=f.trip and (adm or r.seller=me)
 where adm or r.seller=me or r.claimant=me or r.handler=me),'[]'));
end $$;
revoke all on function public.sales_action(uuid,text,text,uuid),public.sales_hub(),public.customer_account(uuid),
 public.sales_collect_payment(uuid,numeric,text,text,uuid,uuid),public.publish_sales_finance(uuid,numeric,numeric,int,boolean) from public,anon;
grant execute on function public.sales_action(uuid,text,text,uuid),public.sales_hub(),public.customer_account(uuid),
 public.sales_collect_payment(uuid,numeric,text,text,uuid,uuid),public.publish_sales_finance(uuid,numeric,numeric,int,boolean) to authenticated;
commit;
