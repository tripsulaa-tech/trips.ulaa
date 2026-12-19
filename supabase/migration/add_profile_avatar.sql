-- Lets the account profile keep a profile photo URL. save_my_profile only kept a fixed list of keys, so the
-- photo was dropped on save and disappeared on the next page load. Safe to re-run.
-- Only a URL on our own image service under avatars/ is accepted.

create or replace function public.save_my_profile(p_data jsonb)
returns boolean
language plpgsql
volatile
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_uid    uuid := auth.uid();
  v_clean  jsonb;
  v_avatar text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from auth.users u where u.id = v_uid and u.email_confirmed_at is not null) then
    raise exception 'Email not confirmed';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Invalid data'; end if;
  if octet_length(p_data::text) > 30000 then raise exception 'Too much data'; end if;

  v_avatar := p_data ->> 'avatar_url';
  if v_avatar is not null and v_avatar !~ '^https://[A-Za-z0-9.-]+/avatars/[0-9a-fA-F-]{36}/[A-Za-z0-9._-]+$' then
    v_avatar := null;
  end if;

  -- Keep only the keys the account page uses.
  v_clean := jsonb_strip_nulls(jsonb_build_object(
    'contact',    p_data -> 'contact',
    'travellers', p_data -> 'travellers',
    'notify',     p_data -> 'notify',
    'docs',       p_data -> 'docs',
    'avatar_url', v_avatar
  ));

  insert into public.customer_profiles (user_id, data, referral_code)
  values (v_uid, v_clean, 'ULAA' || upper(substr(md5(v_uid::text), 1, 6)))
  on conflict (user_id) do update set data = excluded.data, updated_at = now();
  return true;
end;
$function$;

revoke all on function public.save_my_profile(jsonb) from public, anon;
grant execute on function public.save_my_profile(jsonb) to authenticated;
