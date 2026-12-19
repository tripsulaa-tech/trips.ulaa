-- =============================================================================
-- add_customer_profile.sql
-- =============================================================================
-- WHY: the customer account page (/me) lets a signed-in customer keep their own saved
-- contact details, saved travellers, document checklist, notification preferences and a
-- referral code, and send "request a change" notes about a booking to our team.
--
-- SAFETY:
--   * Both tables have row level security ON and NO policies, and every privilege is revoked
--     from anon / authenticated. The only way in is through the functions below.
--   * Each function decides who is asking from auth.uid(), never from an argument.
--   * An account whose email is not confirmed gets nothing.
--   * request_booking_change only accepts a booking whose email equals the caller's verified email.
--   * This does NOT change any booking, payment or enquiry. A change request is only a note for staff.
-- Safe to re-run. Run once in the Supabase SQL Editor before using the new account features.
-- =============================================================================

create table if not exists public.customer_profiles (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  data             jsonb not null default '{}'::jsonb,
  referral_code    text unique,
  -- Rupees of referral reward our team has granted. Edited by staff in the dashboard only.
  referral_credits integer not null default 0 check (referral_credits >= 0),
  updated_at       timestamptz not null default now()
);
alter table public.customer_profiles enable row level security;
revoke all on public.customer_profiles from public, anon, authenticated;

create table if not exists public.customer_change_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  enquiry_id  uuid references public.enquiries(id) on delete set null,
  booking_id  text,
  field       text not null check (field in ('name','phone','email','emergency_contact','city','other')),
  new_value   text not null check (char_length(new_value) between 1 and 300),
  note        text check (note is null or char_length(note) <= 500),
  status      text not null default 'open' check (status in ('open','done','rejected')),
  created_at  timestamptz not null default now()
);
alter table public.customer_change_requests enable row level security;
revoke all on public.customer_change_requests from public, anon, authenticated;
create index if not exists customer_change_requests_user_idx on public.customer_change_requests (user_id, created_at desc);

-- ---------------------------------------------------------------------------
create or replace function public.my_profile()
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  r       public.customer_profiles;
begin
  if v_uid is null then return null; end if;
  select lower(btrim(u.email)) into v_email
    from auth.users u
   where u.id = v_uid and u.email is not null and u.email_confirmed_at is not null;
  if v_email is null or v_email = '' then return null; end if;

  insert into public.customer_profiles (user_id, referral_code)
  values (v_uid, 'ULAA' || upper(substr(md5(v_uid::text), 1, 6)))
  on conflict (user_id) do nothing;

  select * into r from public.customer_profiles where user_id = v_uid;
  return jsonb_build_object(
    'data', r.data,
    'referral_code', r.referral_code,
    'referral_credits', r.referral_credits
  );
end;
$function$;

-- ---------------------------------------------------------------------------
create or replace function public.save_my_profile(p_data jsonb)
returns boolean
language plpgsql
volatile
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_uid   uuid := auth.uid();
  v_clean jsonb;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from auth.users u where u.id = v_uid and u.email_confirmed_at is not null) then
    raise exception 'Email not confirmed';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Invalid data'; end if;
  if octet_length(p_data::text) > 30000 then raise exception 'Too much data'; end if;

  -- Keep only the keys the account page uses.
  v_clean := jsonb_strip_nulls(jsonb_build_object(
    'contact',   p_data -> 'contact',
    'travellers', p_data -> 'travellers',
    'notify',    p_data -> 'notify',
    'docs',      p_data -> 'docs'
  ));

  insert into public.customer_profiles (user_id, data, referral_code)
  values (v_uid, v_clean, 'ULAA' || upper(substr(md5(v_uid::text), 1, 6)))
  on conflict (user_id) do update set data = excluded.data, updated_at = now();
  return true;
end;
$function$;

-- ---------------------------------------------------------------------------
create or replace function public.request_booking_change(
  p_enquiry_id uuid,
  p_field      text,
  p_new_value  text,
  p_note       text default null
)
returns boolean
language plpgsql
volatile
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_uid     uuid := auth.uid();
  v_email   text;
  v_booking text;
  v_name    text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  select lower(btrim(u.email)) into v_email
    from auth.users u
   where u.id = v_uid and u.email is not null and u.email_confirmed_at is not null;
  if v_email is null then raise exception 'Email not confirmed'; end if;

  select e.booking_id, e.full_name into v_booking, v_name
    from public.enquiries e
   where e.id = p_enquiry_id
     and lower(btrim(e.email)) = v_email
     and e.deleted_at is null
     and e.booking_id is not null;
  if not found then raise exception 'Booking not found'; end if;

  if (select count(*) from public.customer_change_requests
       where user_id = v_uid and status = 'open') >= 10 then
    raise exception 'Too many open requests';
  end if;

  insert into public.customer_change_requests (user_id, enquiry_id, booking_id, field, new_value, note)
  values (v_uid, p_enquiry_id, v_booking, p_field, left(btrim(p_new_value), 300), left(nullif(btrim(coalesce(p_note, '')), ''), 500));

  insert into public.notifications (type, title, body, link)
  values ('enquiry', 'Customer change request',
          coalesce(v_name, 'A customer') || ' (' || coalesce(v_booking, 'booking') || ') asked to change ' || p_field,
          '/admin/change-requests');
  return true;
end;
$function$;

revoke all on function public.my_profile() from public, anon;
revoke all on function public.save_my_profile(jsonb) from public, anon;
revoke all on function public.request_booking_change(uuid, text, text, text) from public, anon;
grant execute on function public.my_profile() to authenticated;
grant execute on function public.save_my_profile(jsonb) to authenticated;
grant execute on function public.request_booking_change(uuid, text, text, text) to authenticated;
