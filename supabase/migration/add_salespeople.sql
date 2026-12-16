-- =============================================================================
-- add_salespeople.sql  —  salesperson accounts, managed in Admin
-- =============================================================================
-- Run AFTER add_sales_role.sql, then add_salesperson_admin_actions.sql.
-- Safe to re-run (run the actions file again afterwards).
--
-- Aadhaar: only the LAST 4 DIGITS are stored, never the full number.
-- =============================================================================

create table if not exists public.salespeople (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null unique references auth.users (id) on delete cascade,
  email         text not null unique check (email = lower(email)),
  name          text not null check (char_length(name) between 2 and 100),
  active        boolean not null default true,
  phone         text,
  address       text check (char_length(address) <= 500),
  aadhaar_last4 text check (aadhaar_last4 ~ '^[0-9]{4}$'),
  onboarded_at  timestamptz,
  created_at    timestamptz not null default now()
);

alter table public.salespeople enable row level security;

-- Admins can read the list. Nobody writes through the API: changes go through
-- the manage-salesperson function and complete_sales_onboarding() below.
revoke all on table public.salespeople from anon, authenticated;
grant select on table public.salespeople to authenticated;
drop policy if exists "Admins read salespeople" on public.salespeople;
create policy "Admins read salespeople" on public.salespeople
  for select using (public.is_admin());

-- Sales logins that already exist keep working.
insert into public.salespeople (user_id, email, name, onboarded_at)
select u.id, lower(u.email), left(rpad(split_part(u.email, '@', 1), 2, '_'), 100), now()
  from public.admins a join auth.users u on u.id = a.user_id
 where a.role = 'sales'
on conflict do nothing;

-- A sales login only has access once it is active AND has finished first-time
-- setup. Every existing sales policy uses is_sales(), so this covers them all.
create or replace function public.is_sales()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.admins a
      join public.salespeople s on s.user_id = a.user_id
     where a.user_id = auth.uid() and a.role = 'sales'
       and s.active and s.onboarded_at is not null
  );
$$;

-- For the sign-in screen: does this login still need first-time setup?
create or replace function public.my_sales_status()
returns text
language sql stable security definer set search_path = public
as $$
  select case
           when not active then 'disabled'
           when onboarded_at is null then 'pending'
           else 'active'
         end
    from public.salespeople where user_id = auth.uid();
$$;
revoke execute on function public.my_sales_status() from public, anon;
grant execute on function public.my_sales_status() to authenticated;

-- First-time setup. Runs once, only for the invited person themselves.
create or replace function public.complete_sales_onboarding(
  p_phone text, p_address text, p_aadhaar_last4 text
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from auth.users
                  where id = auth.uid() and coalesce(encrypted_password, '') <> '') then
    raise exception 'PASSWORD_REQUIRED';
  end if;
  if p_phone !~ '^[6-9][0-9]{9}$' then raise exception 'BAD_PHONE'; end if;
  if char_length(trim(p_address)) not between 10 and 500 then raise exception 'BAD_ADDRESS'; end if;
  if p_aadhaar_last4 !~ '^[0-9]{4}$' then raise exception 'BAD_AADHAAR'; end if;

  update public.salespeople
     set phone = p_phone, address = trim(p_address),
         aadhaar_last4 = p_aadhaar_last4, onboarded_at = now()
   where user_id = auth.uid() and active and onboarded_at is null;
  if not found then raise exception 'NOT_ALLOWED'; end if;
end;
$$;
revoke execute on function public.complete_sales_onboarding(text, text, text) from public, anon;
grant execute on function public.complete_sales_onboarding(text, text, text) to authenticated;

-- Used only by the edge function (service role) to find an existing account.
create or replace function public.user_id_by_email(p_email text)
returns uuid
language sql stable security definer set search_path = public
as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;
revoke execute on function public.user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.user_id_by_email(text) to service_role;
