-- CAPTCHA requirement for the public enquiry and waitlist forms.
-- Installed OFF. Turn on only after the site and verify-captcha are deployed:
--   update private.captcha_settings set required = true;
-- Turn off:
--   update private.captcha_settings set required = false;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.captcha_settings (
  id       boolean primary key default true check (id),
  required boolean not null default false
);
insert into private.captcha_settings (id) values (true) on conflict do nothing;

create table if not exists private.captcha_passes (
  client     text primary key, -- hashed IP
  expires_at timestamptz not null
);

create or replace function public.grant_captcha_pass(p_ip text)
returns void
language sql
security definer
set search_path = ''
as $function$
  delete from private.captcha_passes where expires_at < now();
  insert into private.captcha_passes (client, expires_at)
  values (md5(p_ip), now() + interval '10 minutes')
  on conflict (client) do update set expires_at = excluded.expires_at;
$function$;

-- Only the edge function may hand out passes.
revoke all on function public.grant_captcha_pass(text) from public, anon, authenticated;
grant execute on function public.grant_captcha_pass(text) to service_role;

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

  if not exists (
    select 1 from private.captcha_passes where client = md5(ip) and expires_at > now()
  ) then
    raise exception 'CAPTCHA_REQUIRED' using errcode = 'P0001';
  end if;
  return new;
end;
$function$;

revoke all on function public.aac_require_captcha() from public, anon, authenticated;

drop trigger if exists aac_require_captcha on public.enquiries;
create trigger aac_require_captcha before insert on public.enquiries
  for each row execute function public.aac_require_captcha();
drop trigger if exists aac_require_captcha on public.waitlist;
create trigger aac_require_captcha before insert on public.waitlist
  for each row execute function public.aac_require_captcha();
