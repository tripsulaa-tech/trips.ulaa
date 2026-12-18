-- =============================================================================
-- add_admin_take_and_sales_workload.sql
-- 1) An admin can Take an unhandled enquiry, the same as a salesperson.
-- 2) Admin can see which trips each salesperson is working on.
-- Run AFTER add_sales_take_and_ownership.sql and add_referrals_commissions.sql.
-- Safe to re-run.
-- =============================================================================
begin;

create or replace function public.sales_take(p_id uuid) returns void language plpgsql security definer
set search_path=public,pg_temp as $$
declare c ulaa_credit.credit; n text;
begin
 if not (public.is_sales() or public.is_admin()) then return; end if;
 select * into c from ulaa_credit.credit where id=p_id for update;
 if not found then raise exception 'Enquiry not found'; end if;
 if c.handler is null then
  update ulaa_credit.credit set handler=auth.uid() where id=p_id;
  insert into ulaa_credit.events(id,action,target,note) values(p_id,'Take handler',auth.uid(),'Took enquiry');
 elsif c.handler<>auth.uid() then
  select name into n from ulaa_credit.team where user_id=c.handler;
  raise exception 'Already handled by %', coalesce(n,'Admin');
 end if;
end $$;

-- Per salesperson and trip: enquiries they handle (open and in total) and
-- enquiries credited to them through their referral code.
create or replace function public.admin_salesperson_workload()
returns table (user_id uuid, trip_id uuid, trip_title text, handled_open bigint, handled_total bigint, referred bigint)
language sql stable security definer set search_path=public,pg_temp as $$
 select w.user_id, w.trip_id, max(w.trip_title) as trip_title,
        count(*) filter (where w.mine and w.is_open) as handled_open,
        count(*) filter (where w.mine) as handled_total,
        count(*) filter (where w.referral) as referred
   from (
     select c.handler as user_id, e.trip_id, e.trip_title, true as mine, false as referral,
            (e.cancelled_at is null and not coalesce(e.is_no_show,false)
             and e.journey_stage is distinct from 'not_interested'
             and e.booking_status is distinct from 'completed') as is_open
       from ulaa_credit.credit c join public.enquiries e on e.id=c.id
      where c.handler is not null and e.deleted_at is null
     union all
     select c.seller, e.trip_id, e.trip_title, false, true, false
       from ulaa_credit.credit c join public.enquiries e on e.id=c.id
      where c.seller is not null and e.deleted_at is null and e.cancelled_at is null
   ) w
  where public.is_admin() and w.trip_id is not null
    and exists (select 1 from public.salespeople s where s.user_id=w.user_id)
  group by w.user_id, w.trip_id
  order by handled_open desc, handled_total desc;
$$;

revoke all on function public.sales_take(uuid), public.admin_salesperson_workload() from public, anon;
grant execute on function public.sales_take(uuid), public.admin_salesperson_workload() to authenticated;
notify pgrst, 'reload schema';
commit;
