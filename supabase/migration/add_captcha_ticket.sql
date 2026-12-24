-- CAPTCHA pass that travels with the request instead of relying on the IP.
-- Run after add_captcha_passes.sql. Safe to run again. Does not turn CAPTCHA on.

create table if not exists private.captcha_tickets (
  ticket     uuid primary key default gen_random_uuid(),
  expires_at timestamptz not null default now() + interval '10 minutes'
);

create or replace function public.grant_captcha_ticket()
returns uuid
language sql
security definer
set search_path = ''
as $function$
  delete from private.captcha_tickets where expires_at < now();
  insert into private.captcha_tickets default values returning ticket;
$function$;

-- Only the edge function may hand out tickets.
revoke all on function public.grant_captcha_ticket() from public, anon, authenticated;
grant execute on function public.grant_captcha_ticket() to service_role;

create or replace function public.aac_require_captcha()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  headers json := nullif(current_setting('request.headers', true), '')::json;
  ip      text;
begin
  ip := coalesce(
    headers ->> 'cf-connecting-ip',
    nullif(trim(split_part(headers ->> 'x-forwarded-for', ',', 1)), '')
  );
  if ip is null or public.is_staff()
     or not (select required from private.captcha_settings) then
    return new;
  end if;

  -- New site: ticket header. Cached old pages: IP pass.
  if not exists (
    select 1 from private.captcha_tickets
    where ticket::text = headers ->> 'x-captcha-pass' and expires_at > now()
  ) and not exists (
    select 1 from private.captcha_passes where client = md5(ip) and expires_at > now()
  ) then
    raise exception 'CAPTCHA_REQUIRED' using errcode = 'P0001';
  end if;
  return new;
end;
$function$;

revoke all on function public.aac_require_captcha() from public, anon, authenticated;
