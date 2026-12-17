-- Run once in Supabase SQL Editor after the lead, booking and sales migrations.
-- Uses the existing send-push function and edge_function_secret in Vault.
-- Enable pg_cron and pg_net for scheduled checks and background delivery.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;

alter table public.enquiries
  add column if not exists follow_up_notified_on date,
  add column if not exists booking_follow_up_notified_on date;

-- A second callback later on the same day is a new appointment. An edit to
-- contact notes alone is not. Keep the two reminder channels independent.
create or replace function public.reset_follow_up_delivery()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.follow_up_at, new.follow_up_time) is distinct from
     (old.follow_up_at, old.follow_up_time) then
    new.follow_up_notified_on := null;
  end if;
  if (new.booking_follow_up_at, new.booking_follow_up_time, new.booking_follow_up_type)
     is distinct from (old.booking_follow_up_at, old.booking_follow_up_time, old.booking_follow_up_type) then
    new.booking_follow_up_notified_on := null;
  end if;
  return new;
end;
$$;
drop trigger if exists reset_follow_up_delivery on public.enquiries;
create trigger reset_follow_up_delivery before update on public.enquiries
for each row execute function public.reset_follow_up_delivery();

create or replace function public.notify_due_follow_ups()
returns void language plpgsql security definer set search_path = ''
as $$
declare
  moment timestamp := now() at time zone 'Asia/Kolkata';
  rec record;
  kind text;
  due_day date;
  due_time text;
  heading text;
  detail text;
  target text;
  secret text;
begin
  -- Also guard against a concurrent manual invocation.
  if not pg_try_advisory_xact_lock(711931753) then return; end if;
  begin
    select decrypted_secret into secret from vault.decrypted_secrets
      where name = 'edge_function_secret' limit 1;
  exception when others then
    raise warning 'Push credentials unavailable. In-app alerts remain enabled.';
  end;

  -- Catch up after a brief outage or midnight rollover without flooding the
  -- inbox with historic reminders on installation. Older items stay on the desk.
  for rec in
    select * from public.enquiries
    where deleted_at is null and cancelled_at is null and not coalesce(is_no_show, false)
      and booking_state = 'active' and journey_stage not in ('not_interested','cancelled','completed')
      and coalesce(booking_status, '') not in ('completed','cancelled')
      and ((follow_up_at between moment::date - 1 and moment::date
            and follow_up_notified_on is distinct from follow_up_at)
        or (booking_follow_up_at between moment::date - 1 and moment::date
            and booking_follow_up_notified_on is distinct from booking_follow_up_at))
    for update skip locked
  loop
    foreach kind in array array['lead','booking'] loop
      if kind = 'lead' then
        if rec.status <> 'contacted' or rec.follow_up_notified_on is not distinct from rec.follow_up_at then continue; end if;
        due_day := rec.follow_up_at;
        due_time := rec.follow_up_time;
        heading := 'Follow up with ' || rec.full_name;
      else
        if rec.booking_follow_up_notified_on is not distinct from rec.booking_follow_up_at then continue; end if;
        if rec.booking_follow_up_type = 'balance_payment' and
           (rec.is_paid or rec.journey_stage in ('fully_paid','checked_in')
            or rec.booking_status = 'fully_paid' or (rec.total_amount > 0 and rec.amount_paid >= rec.total_amount)) then
          continue;
        end if;
        due_day := rec.booking_follow_up_at;
        due_time := rec.booking_follow_up_time;
        heading := initcap(replace(coalesce(rec.booking_follow_up_type, 'booking reminder'), '_', ' ')) || ' · ' || rec.full_name;
      end if;
      if due_time is not null and due_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' then
        due_time := null;
      end if;
      if due_day is null or due_day < moment::date - 1 or
         due_day + coalesce(due_time::time, time '00:00') > moment then continue; end if;

      detail := coalesce(rec.trip_title, 'General enquiry') || ' · ' || to_char(due_day, 'DD Mon')
        || coalesce(' at ' || due_time || ' IST', '');
      target := '/admin/enquiries/' || rec.id::text;
      insert into public.notifications(type, title, body, link)
        values (kind || '_follow_up_due', heading, detail, target);
      if kind = 'lead' then
        update public.enquiries set follow_up_notified_on = due_day where id = rec.id;
      else
        update public.enquiries set booking_follow_up_notified_on = due_day where id = rec.id;
      end if;
      if nullif(secret, '') is not null then
        begin
          perform net.http_post(
            url := 'https://wyxijpnrrozidcpwefdd.supabase.co/functions/v1/send-push',
            headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || secret),
            body := jsonb_build_object('title',heading,'body',detail,'link',target)
          );
        exception when others then
          raise warning 'Push queue failed for %: %', rec.id, sqlerrm;
        end;
      end if;
    end loop;
  end loop;
end;
$$;
revoke all on function public.notify_due_follow_ups() from public, anon, authenticated;

do $$
begin
  if exists (select from pg_publication where pubname = 'supabase_realtime')
    and not exists (select from pg_publication_tables where pubname = 'supabase_realtime'
                    and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
select cron.schedule('notify-due-follow-ups', '* * * * *', 'select public.notify_due_follow_ups()');
commit;
