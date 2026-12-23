-- =============================================================================
-- Cuts database load from two frequently polled admin reads.
-- Run AFTER add_notification_audience_and_cleanup.sql and
-- add_contact_change_requests.sql. Safe to re-run.
--
-- 1. my_notifications compared enquiries.id::text to the link, which cannot use
--    the primary key, so enquiries could be scanned once per notification.
-- 2. admin_list_customer_accounts looks enquiries up by lower(btrim(email))
--    several times per account, with no matching index.
-- Who sees which notification is unchanged.
-- =============================================================================
begin;

create or replace view public.my_notifications
with (security_invoker = true) as
select n.id, n.type, n.title, n.body, n.link,
  (r.notification_id is not null) as is_read, n.created_at
from public.notifications n
left join public.notification_reads r on r.notification_id = n.id and r.user_id = (select auth.uid())
where (n.recipient is null or n.recipient = (select auth.uid())
       or ((select public.is_admin()) and n.type like '%follow_up_due'))
  and (not n.admin_only or (select public.is_admin()))
  and r.cleared_at is null
  and (
    n.link is null
    or n.link !~ '^/admin/enquiries/[0-9a-fA-F-]{36}'
    or exists (
      select 1 from public.enquiries e
      where e.id = case
          when n.link ~ '^/admin/enquiries/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
          then substring(n.link from '^/admin/enquiries/([0-9a-fA-F-]{36})')::uuid
        end
        and e.deleted_at is null
    )
  );
grant select on public.my_notifications to authenticated;

create index if not exists enquiries_email_lookup_idx
  on public.enquiries (lower(btrim(email)));

notify pgrst, 'reload schema';
commit;
