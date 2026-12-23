-- =============================================================================
-- add_notification_audience_and_cleanup.sql
-- 1. Sales logins only get notifications meant for them: follow-ups on enquiries
--    they handle, a new enquiry that came with their referral code, and their
--    referral decisions. Everything else is admin only.
-- 2. Deleting an enquiry also removes its notifications, change requests and
--    referral history.
--
-- Run AFTER add_referral_auto_assign.sql and add_claim_after_full_payment.sql.
-- Then redeploy the push function (push is filtered there):
--   supabase functions deploy send-push --no-verify-jwt
-- Safe to re-run.
-- =============================================================================
begin;

-- ---- 1. Who a notification is for ------------------------------------------
create or replace function public.route_notification()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare who uuid;
begin
  if new.recipient is not null or new.admin_only then return new; end if;
  if new.type like '%follow_up_due' then
    select c.handler into who
      from ulaa_credit.credit c join ulaa_credit.team t on t.user_id = c.handler and t.enabled
     where c.id::text = substring(new.link from '^/admin/enquiries/([0-9a-fA-F-]{36})');
  end if;
  if who is null then new.admin_only := true; else new.recipient := who; end if;
  return new;
end $$;
drop trigger if exists route_notification on public.notifications;
create trigger route_notification before insert on public.notifications
  for each row execute function public.route_notification();

-- Older notifications that went to everyone become admin only.
update public.notifications set admin_only = true where recipient is null and not admin_only;

-- Same view as before, except admins still see follow-ups addressed to a salesperson.
create or replace view public.my_notifications
with (security_invoker = true) as
select n.id, n.type, n.title, n.body, n.link,
  (r.notification_id is not null) as is_read, n.created_at
from public.notifications n
left join public.notification_reads r on r.notification_id = n.id and r.user_id = auth.uid()
where (n.recipient is null or n.recipient = auth.uid()
       or (public.is_admin() and n.type like '%follow_up_due'))
  and (not n.admin_only or public.is_admin())
  and r.cleared_at is null
  and (
    n.link is null
    or n.link !~ '^/admin/enquiries/[0-9a-fA-F-]{36}'
    or exists (
      select 1 from public.enquiries e
      where e.id::text = substring(n.link from '^/admin/enquiries/([0-9a-fA-F-]{36})')
        and e.deleted_at is null
    )
  );
grant select on public.my_notifications to authenticated;

-- Tell a salesperson about an enquiry assigned to them by their referral code.
create or replace function public.notify_referral_assigned()
returns trigger language plpgsql security definer set search_path = public, extensions, net, pg_temp as $$
declare e public.enquiries; heading text; detail text; target text;
begin
  if new.handler is null or new.handler is distinct from new.seller then return new; end if;
  if tg_op = 'UPDATE' and old.handler is not distinct from new.handler then return new; end if;
  select * into e from public.enquiries where id = new.id;
  if not found then return new; end if;
  heading := 'Your referral: ' || e.full_name;
  detail := coalesce(e.trip_title, 'General enquiry') || ' · assigned to you';
  target := '/admin/enquiries/' || e.id::text;
  insert into public.notifications(type, title, body, link, recipient)
  values ('new_enquiry', heading, detail, target, new.handler);
  begin
    perform net.http_post(
      url := 'https://wyxijpnrrozidcpwefdd.supabase.co/functions/v1/send-push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'edge_function_secret' limit 1)),
      body := jsonb_build_object('title', heading, 'body', detail, 'link', target)
    );
  exception when others then
    raise warning 'send-push call failed: %', sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists notify_referral_assigned on ulaa_credit.credit;
create trigger notify_referral_assigned after insert or update of handler on ulaa_credit.credit
  for each row execute function public.notify_referral_assigned();

-- ---- 2. Clean up when an enquiry is deleted ---------------------------------
create or replace function public.cleanup_deleted_enquiry()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Every notification link carries the enquiry id. Read marks cascade.
  delete from public.notifications
   where link like '%' || old.id::text || '%'
      or (old.booking_id is not null and link = '/admin/change-requests'
          and position('(' || old.booking_id || ')' in coalesce(body, '')) > 0);
  -- Soft delete (trip removed): only the notifications go; records are kept.
  if tg_op = 'UPDATE' then return new; end if;
  delete from public.customer_change_requests where enquiry_id = old.id;
  delete from ulaa_credit.events where id = old.id;
  return old;
end $$;
drop trigger if exists zz_cleanup_deleted_enquiry on public.enquiries;
create trigger zz_cleanup_deleted_enquiry before delete on public.enquiries
  for each row execute function public.cleanup_deleted_enquiry();
drop trigger if exists zz_cleanup_soft_deleted_enquiry on public.enquiries;
create trigger zz_cleanup_soft_deleted_enquiry after update of deleted_at on public.enquiries
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.cleanup_deleted_enquiry();

-- Leftovers from enquiries deleted before this ran.
delete from public.notifications n
 where n.link ~ '(/admin/enquiries/|enquiry=|customer=)[0-9a-fA-F-]{36}'
   and not exists (
     select 1 from public.enquiries e
      where e.deleted_at is null
        and e.id::text = substring(n.link from '(?:/admin/enquiries/|enquiry=|customer=)([0-9a-fA-F-]{36})'));

notify pgrst, 'reload schema';
commit;
