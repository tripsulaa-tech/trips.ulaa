-- =============================================================================
-- add_salesperson_history.sql  —  account activity, last active, own name
-- =============================================================================
-- Run AFTER add_salesperson_admin_actions.sql and
-- add_activity_actor_and_notification_reads.sql. Safe to re-run.
-- History starts when this is run; only the last sign-in can be recovered.
-- =============================================================================

create table if not exists public.salesperson_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.salespeople (user_id) on delete cascade,
  action     text not null,
  details    text,
  created_at timestamptz not null default now()
);
create index if not exists salesperson_events_user_idx on public.salesperson_events (user_id, created_at desc);
-- No policies and no grants: written by triggers, read by the function below.
alter table public.salesperson_events enable row level security;
revoke all on table public.salesperson_events from anon, authenticated;

-- Sign-ins and password changes. A logging problem must never block a login.
create or replace function public.log_salesperson_auth_event()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  begin
    if exists (select 1 from public.salespeople where user_id = new.id) then
      if new.encrypted_password is distinct from old.encrypted_password then
        insert into public.salesperson_events (user_id, action) values (new.id, 'Password changed');
      end if;
      if new.last_sign_in_at is distinct from old.last_sign_in_at then
        insert into public.salesperson_events (user_id, action) values (new.id, 'Signed in');
      end if;
    end if;
  exception when others then
    raise warning 'salesperson event not logged: %', sqlerrm;
  end;
  return new;
end;
$$;
drop trigger if exists log_salesperson_auth_event on auth.users;
create trigger log_salesperson_auth_event
  after update of encrypted_password, last_sign_in_at on auth.users
  for each row execute function public.log_salesperson_auth_event();

-- Changes to the salesperson's own record.
create or replace function public.log_salesperson_profile_event()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  who     text := case when auth.uid() = new.user_id then 'By them' else 'By an admin' end;
  changed text;
begin
  if old.onboarded_at is null and new.onboarded_at is not null then
    insert into public.salesperson_events (user_id, action) values (new.user_id, 'Finished first-time setup');
    return new;
  end if;
  if new.active is distinct from old.active then
    insert into public.salesperson_events (user_id, action, details)
    values (new.user_id, case when new.active then 'Access enabled' else 'Access disabled' end, who);
  end if;
  changed := concat_ws(', ',
    case when new.name is distinct from old.name then 'name' end,
    case when new.phone is distinct from old.phone then 'phone' end,
    case when new.address is distinct from old.address then 'address' end,
    case when new.aadhaar_last4 is distinct from old.aadhaar_last4 then 'Aadhaar' end);
  if changed <> '' then
    insert into public.salesperson_events (user_id, action, details)
    values (new.user_id, 'Details updated: ' || changed, who);
  end if;
  return new;
end;
$$;
drop trigger if exists log_salesperson_profile_event on public.salespeople;
create trigger log_salesperson_profile_event
  after update on public.salespeople
  for each row execute function public.log_salesperson_profile_event();

-- Waitlist status changes made by a salesperson.
create or replace function public.log_salesperson_waitlist_event()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status
     and exists (select 1 from public.salespeople where user_id = auth.uid()) then
    insert into public.salesperson_events (user_id, action, details)
    values (auth.uid(), 'Waitlist: ' || old.status || ' → ' || new.status,
            concat_ws(' · ', new.full_name, new.trip_title));
  end if;
  return new;
end;
$$;
drop trigger if exists log_salesperson_waitlist_event on public.waitlist;
create trigger log_salesperson_waitlist_event
  after update of status on public.waitlist
  for each row execute function public.log_salesperson_waitlist_event();

insert into public.salesperson_events (user_id, action, created_at)
select s.user_id, 'Signed in', u.last_sign_in_at
  from public.salespeople s join auth.users u on u.id = s.user_id
 where u.last_sign_in_at is not null
   and not exists (select 1 from public.salesperson_events e where e.user_id = s.user_id);

-- Enquiry actions and account events in one timeline.
create or replace function public.admin_salesperson_activity(p_user uuid, p_limit int, p_offset int)
returns table (action text, details text, created_at timestamptz,
               enquiry_id uuid, customer text, trip text, total bigint)
language sql stable security definer set search_path = public
as $$
  select t.*, count(*) over ()
    from (
      select l.action, l.details, l.created_at, l.enquiry_id, e.full_name, e.trip_title
        from public.activity_log l left join public.enquiries e on e.id = l.enquiry_id
       where l.actor_id = p_user
      union all
      select v.action, v.details, v.created_at, null::uuid, null::text, null::text
        from public.salesperson_events v where v.user_id = p_user
    ) t (action, details, created_at, enquiry_id, customer, trip)
   where public.is_admin()
   order by t.created_at desc
   limit least(p_limit, 200) offset p_offset;
$$;

create or replace function public.admin_salesperson_last_active()
returns table (user_id uuid, last_active timestamptz)
language sql stable security definer set search_path = public
as $$
  select s.user_id, greatest(
           (select max(l.created_at) from public.activity_log l where l.actor_id = s.user_id),
           (select max(v.created_at) from public.salesperson_events v
             where v.user_id = s.user_id and coalesce(v.details, '') <> 'By an admin'))
    from public.salespeople s
   where public.is_admin();
$$;

-- The signed-in salesperson's name, for the header and sidebar.
create or replace function public.my_sales_name()
returns text
language sql stable security definer set search_path = public
as $$ select name from public.salespeople where user_id = auth.uid(); $$;

revoke execute on function public.admin_salesperson_activity(uuid, int, int) from public, anon;
revoke execute on function public.admin_salesperson_last_active() from public, anon;
revoke execute on function public.my_sales_name() from public, anon;
grant execute on function public.admin_salesperson_activity(uuid, int, int) to authenticated;
grant execute on function public.admin_salesperson_last_active() to authenticated;
grant execute on function public.my_sales_name() to authenticated;
