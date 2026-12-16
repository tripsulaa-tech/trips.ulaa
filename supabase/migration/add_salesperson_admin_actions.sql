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

create or replace function public.admin_remove_salesperson(p_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  delete from public.salespeople where id = p_id returning user_id into v_user;
  if v_user is null then raise exception 'Salesperson not found.'; end if;
  delete from public.admins where user_id = v_user and role = 'sales';
end;
$$;

revoke execute on function public.admin_add_salesperson(text, text) from public, anon;
revoke execute on function public.admin_set_salesperson_active(uuid, boolean) from public, anon;
revoke execute on function public.admin_remove_salesperson(uuid) from public, anon;
grant execute on function public.admin_add_salesperson(text, text) to authenticated;
grant execute on function public.admin_set_salesperson_active(uuid, boolean) to authenticated;
grant execute on function public.admin_remove_salesperson(uuid) to authenticated;

-- Only the old invite function used this.
drop function if exists public.user_id_by_email(text);
