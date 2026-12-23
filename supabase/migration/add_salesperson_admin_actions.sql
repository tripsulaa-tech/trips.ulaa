-- =============================================================================
-- add_salesperson_admin_actions.sql  —  manage salespeople without email/CLI
-- =============================================================================
-- Run AFTER add_salespeople.sql. Safe to re-run.
-- The login itself is created in Supabase -> Authentication -> Users ->
-- Create new user. The admin page then gives or takes away access.
-- =============================================================================

create or replace function public.admin_add_salesperson(p_name text, p_email text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_email text := lower(trim(p_email));
  v_id    uuid;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  if char_length(trim(p_name)) not between 2 and 100 then
    raise exception 'Enter the name (2 to 100 characters).';
  end if;
  select id into v_id from auth.users where lower(email) = v_email limit 1;
  if v_id is null then
    raise exception 'No login with that email yet. Create it in Supabase (Authentication, Users) first.';
  end if;
  if exists (select 1 from public.admins where user_id = v_id and role = 'admin') then
    raise exception 'That email belongs to an admin.';
  end if;
  if exists (select 1 from public.salespeople where user_id = v_id) then
    raise exception 'That email is already on the salesperson list.';
  end if;

  insert into public.salespeople (user_id, email, name) values (v_id, v_email, trim(p_name));
  insert into public.admins (user_id, role) values (v_id, 'sales') on conflict (user_id) do nothing;
end;
$$;

create or replace function public.admin_set_salesperson_active(p_id uuid, p_active boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  update public.salespeople set active = p_active where id = p_id returning user_id into v_user;
  if v_user is null then raise exception 'Salesperson not found.'; end if;
  if p_active then
    insert into public.admins (user_id, role) values (v_user, 'sales') on conflict (user_id) do nothing;
  else
    delete from public.admins where user_id = v_user and role = 'sales';
  end if;
end;
$$;

-- Removing also deletes the Supabase login (admins and salespeople rows cascade).
create or replace function public.admin_remove_salesperson(p_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  select user_id into v_user from public.salespeople where id = p_id;
  if v_user is null then raise exception 'Salesperson not found.'; end if;
  if exists (select 1 from public.admins where user_id = v_user and role = 'admin') then
    delete from public.salespeople where id = p_id;  -- never delete an admin's login
  else
    delete from auth.users where id = v_user;
  end if;
end;
$$;

-- Edits from the admin page.
drop function if exists public.admin_update_salesperson(uuid, text, text, text);
create or replace function public.admin_update_salesperson(
  p_id uuid, p_name text, p_phone text, p_address text, p_aadhaar_last4 text default null
) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  if char_length(trim(p_name)) not between 2 and 100 then
    raise exception 'Enter the name (2 to 100 characters).';
  end if;
  if trim(p_phone) <> '' and trim(p_phone) !~ '^[6-9][0-9]{9}$' then
    raise exception 'Enter a valid 10-digit mobile number.';
  end if;
  if char_length(trim(p_address)) > 500 then raise exception 'The address is too long.'; end if;

  update public.salespeople
     set name = trim(p_name), phone = nullif(trim(p_phone), ''), address = nullif(trim(p_address), ''),
         aadhaar_last4 = coalesce(p_aadhaar_last4, aadhaar_last4)  -- null keeps the saved one
   where id = p_id returning user_id into v_user;
  if v_user is null then raise exception 'Salesperson not found.'; end if;
end;
$$;

-- Supabase logins that are neither admins nor on the salesperson list, newest first.
drop function if exists public.admin_list_unadded_logins();
create function public.admin_list_unadded_logins()
returns table (email text, created_at timestamptz, last_sign_in_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select lower(u.email)::text, u.created_at, u.last_sign_in_at from auth.users u
   where public.is_admin() and u.email is not null
     and not exists (select 1 from public.admins a where a.user_id = u.id and a.role = 'admin')
     and not exists (select 1 from public.salespeople s where s.user_id = u.id)
   order by u.created_at desc;
$$;

revoke execute on function public.admin_add_salesperson(text, text) from public, anon;
revoke execute on function public.admin_set_salesperson_active(uuid, boolean) from public, anon;
revoke execute on function public.admin_remove_salesperson(uuid) from public, anon;
grant execute on function public.admin_add_salesperson(text, text) to authenticated;
grant execute on function public.admin_set_salesperson_active(uuid, boolean) to authenticated;
grant execute on function public.admin_remove_salesperson(uuid) to authenticated;

revoke execute on function public.admin_update_salesperson(uuid, text, text, text, text) from public, anon;
revoke execute on function public.admin_list_unadded_logins() from public, anon;
grant execute on function public.admin_update_salesperson(uuid, text, text, text, text) to authenticated;
grant execute on function public.admin_list_unadded_logins() to authenticated;

-- Only the old invite function used this.
drop function if exists public.user_id_by_email(text);

-- Name and phone are copied to the Supabase Users screen, whether they were
-- changed by an admin or filled in by the salesperson at first sign-in.
create or replace function public.sync_salesperson_to_auth()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update auth.users
     set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('display_name', new.name)
   where id = new.user_id;
  if new.phone is not null then
    update auth.users set phone = '91' || new.phone where id = new.user_id;
  elsif tg_op = 'UPDATE' and old.phone is not null then
    update auth.users set phone = null where id = new.user_id;
  end if;
  return new;
exception when unique_violation then
  raise exception 'That mobile number is already used by another login.';
end;
$$;

drop trigger if exists sync_salesperson_to_auth on public.salespeople;
create trigger sync_salesperson_to_auth
  after insert or update of name, phone on public.salespeople
  for each row execute function public.sync_salesperson_to_auth();

-- Copy what is already saved.
update public.salespeople set name = name, phone = phone;
