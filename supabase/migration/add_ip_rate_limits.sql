-- Per-IP rate limits for everything an anonymous visitor can create.
-- Run once in the Supabase SQL editor. Safe to run again.
-- The existing per-phone/email limit stays; this one stops a bot that changes
-- its phone and email on every request. Signed-in staff are never limited.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.rate_limits (
  bucket       text        not null,
  client       text        not null, -- hashed IP, the raw address is not stored
  window_start timestamptz not null,
  hits         integer     not null default 1,
  primary key (bucket, client, window_start)
);

-- Trigger arguments: bucket name, max rows per window, window length in seconds.
create or replace function public.aac_ip_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  headers json := nullif(current_setting('request.headers', true), '')::json;
  ip      text;
  secs    integer := tg_argv[2]::integer;
  total   integer;
begin
  -- No headers = SQL editor or cron job, not a web request.
  ip := coalesce(
    headers ->> 'cf-connecting-ip',
    nullif(trim(split_part(headers ->> 'x-forwarded-for', ',', 1)), '')
  );
  if ip is null or public.is_staff() then
    return new;
  end if;

  insert into private.rate_limits as r (bucket, client, window_start)
  values (tg_argv[0], md5(ip), to_timestamp(floor(extract(epoch from now()) / secs) * secs))
  on conflict (bucket, client, window_start) do update set hits = r.hits + 1
  returning r.hits into total;

  if total > tg_argv[1]::integer then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;

  return new;
end;
$function$;

revoke all on function public.aac_ip_rate_limit() from public, anon, authenticated;

-- Limits are generous because many mobile users and trip groups share one IP.
do $$
declare
  l record;
begin
  for l in
    select * from (values
      ('enquiries',              'enquiry',   60, 3600),
      ('waitlist',               'waitlist',  30, 3600),
      ('completed_trip_likes',   'like',      60,  600),
      ('ftwin_rooms',            'room',      20, 3600),
      ('yaaru_avan_rooms',       'room',      20, 3600),
      ('ftwin_players',          'join',     100,  600),
      ('yaaru_avan_players',     'join',     100,  600),
      ('yaaru_avan_share_links', 'share',     20, 3600)
    ) as t(tbl, bucket, max_hits, secs)
  loop
    if to_regclass('public.' || l.tbl) is null then
      raise notice 'Skipped %: table not found', l.tbl;
      continue;
    end if;
    execute format('drop trigger if exists aac_ip_rate_limit on public.%I', l.tbl);
    execute format(
      'create trigger aac_ip_rate_limit before insert on public.%I
         for each row execute function public.aac_ip_rate_limit(%L, %L, %L)',
      l.tbl, l.bucket, l.max_hits, l.secs);
  end loop;
end;
$$;

-- To undo:  drop function public.aac_ip_rate_limit() cascade;
