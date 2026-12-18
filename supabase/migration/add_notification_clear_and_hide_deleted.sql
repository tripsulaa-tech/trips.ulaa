-- =============================================================================
-- add_notification_clear_and_hide_deleted.sql
-- 1. A notification about an enquiry that has since been deleted no longer shows in
--    anyone's bell (admin or sales), and it drops out of the unread count too.
--    It comes back by itself if the enquiry is restored.
-- 2. "Clear all": each person can clear their own bell. Clearing is per person
--    (stored on their own notification_reads row), so it never removes anything
--    for anyone else.
-- Run AFTER add_referral_claim_notifications.sql. Safe to re-run.
-- =============================================================================
begin;

alter table public.notification_reads add column if not exists cleared_at timestamptz;

create or replace view public.my_notifications
with (security_invoker = true) as
select n.id, n.type, n.title, n.body, n.link,
  (r.notification_id is not null) as is_read, n.created_at
from public.notifications n
left join public.notification_reads r on r.notification_id = n.id and r.user_id = auth.uid()
where (n.recipient is null or n.recipient = auth.uid())
  and (not n.admin_only or public.is_admin())
  and r.cleared_at is null
  -- Links to an enquiry page are hidden once that enquiry is deleted (soft or hard).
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

commit;
