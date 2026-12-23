-- =============================================================================
-- add_delete_customer_account.sql
-- =============================================================================
-- Run once in Supabase -> SQL Editor, AFTER add_salesperson_admin_actions.sql and
-- add_admin_accounts_and_change_requests.sql. Safe to re-run.
--
-- 1. admin_delete_customer_account: the Accounts page can delete a customer's
--    website login. Their profile and change requests go with it (cascade).
--    Bookings, enquiries and payments are NOT touched. Staff logins are refused.
-- 2. admin_list_unadded_logins: also returns the dates, newest login first.
-- =============================================================================
begin;

create or replace function public.admin_delete_customer_account(p_user_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  if exists (select 1 from public.admins where user_id = p_user_id)
     or exists (select 1 from public.salespeople where user_id = p_user_id) then
    raise exception 'That is a staff login. Manage it from Salespeople or Supabase.';
  end if;
  delete from auth.users where id = p_user_id;
  if not found then raise exception 'Account not found.'; end if;
end;
$$;

revoke all on function public.admin_delete_customer_account(uuid) from public, anon;
grant execute on function public.admin_delete_customer_account(uuid) to authenticated;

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

revoke execute on function public.admin_list_unadded_logins() from public, anon;
grant execute on function public.admin_list_unadded_logins() to authenticated;

notify pgrst, 'reload schema';
commit;
