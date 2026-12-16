-- =============================================================================
-- add_activity_actor_and_notification_reads.sql
-- =============================================================================
-- Two things, both for running the admin panel with more than one person:
--
--   1. WHO DID IT. Every row in activity_log now records the signed-in person
--      (id, email, and whether they are an 'admin' or 'sales') who caused it.
--      It is stamped by the database itself, so it can't be left out or faked
--      by the browser. Rows made by the public website form, or written before
--      this migration, have no person and are shown as such.
--
--   2. READ STATE PER PERSON. Until now a notification was "read" for everyone
--      the moment one person opened it. Each person now has their own read
--      marks (notification_reads), so a lead can't look handled just because
--      someone else opened the bell.
--
-- Run after add_sales_role.sql (it uses is_staff() and the admins.role column).
-- Safe to re-run. Deploy the front end after running this, not before.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Who did it
-- -----------------------------------------------------------------------------
alter table public.activity_log
  add column if not exists actor_id    uuid,
  add column if not exists actor_email text,
  add column if not exists actor_role  text;

create or replace function public.stamp_activity_actor()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  uid uuid := auth.uid();
begin
  -- Always overwrite whatever the client sent: the stamp is the database's word.
  if uid is null then
    -- Public website visitor, or a scheduled job: no signed-in person.
    new.actor_id    := null;
    new.actor_email := null;
    new.actor_role  := null;
    return new;
  end if;

  new.actor_id    := uid;
  new.actor_email := nullif(auth.jwt() ->> 'email', '');
  new.actor_role  := (select a.role from public.admins a where a.user_id = uid);
  return new;
end;
$function$;

drop trigger if exists aaa_stamp_activity_actor on public.activity_log;
create trigger aaa_stamp_activity_actor
  before insert on public.activity_log
  for each row execute function public.stamp_activity_actor();


-- -----------------------------------------------------------------------------
-- 2. Notification read state, per person
-- -----------------------------------------------------------------------------
create table if not exists public.notification_reads (
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id         uuid not null default auth.uid(),
  read_at         timestamptz not null default now(),
  constraint notification_reads_pkey primary key (notification_id, user_id)
);

create index if not exists notification_reads_user_idx
  on public.notification_reads (user_id);

alter table public.notification_reads enable row level security;

-- Each person can see and change only their own read marks.
drop policy if exists "Staff manage own notification reads" on public.notification_reads;
create policy "Staff manage own notification reads" on public.notification_reads
  for all
  using (user_id = auth.uid() and public.is_staff())
  with check (user_id = auth.uid() and public.is_staff());

-- The notification list as the signed-in person sees it: same columns as the
-- table, but is_read now means "read by ME". security_invoker keeps the
-- existing row-level rules on notifications in force.
create or replace view public.my_notifications
with (security_invoker = true) as
select
  n.id,
  n.type,
  n.title,
  n.body,
  n.link,
  (r.notification_id is not null) as is_read,
  n.created_at
from public.notifications n
left join public.notification_reads r
  on r.notification_id = n.id
 and r.user_id = auth.uid();

grant select on public.my_notifications to authenticated;

-- Carry over what was already read, for everyone currently on the admins list,
-- so nobody gets an old pile of "unread" the moment this goes live.
insert into public.notification_reads (notification_id, user_id)
select n.id, a.user_id
  from public.notifications n
 cross join public.admins a
 where n.is_read = true
on conflict do nothing;

-- Sales no longer needs to modify notifications at all (read marks live in
-- notification_reads), so take that permission away again.
drop policy if exists "Sales update notifications" on public.notifications;
