-- =============================================================================
-- harden_db_access.sql  (security audit item 16)
-- Run once in the Supabase SQL editor. Safe to re-run.
-- Needs add_sales_role.sql (is_staff) to have been run already.
-- =============================================================================

begin;

-- 1. Push notifications carry traveller names and emails. The old policy let ANY
--    signed-in user (including a customer) register a device and receive them.
do $$
declare r record;
begin
  for r in select policyname from pg_policies
            where schemaname = 'public' and tablename = 'push_subscriptions'
  loop
    execute format('drop policy %I on public.push_subscriptions', r.policyname);
  end loop;
end $$;

alter table public.push_subscriptions enable row level security;

create policy "Staff manage own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using (auth.uid() = admin_id)
  with check (auth.uid() = admin_id and public.is_staff());

-- Remove any device registered by someone who is not on the staff list.
delete from public.push_subscriptions s
 where not exists (select 1 from public.admins a where a.user_id = s.admin_id);


-- 2. A public booking is priced by the database. Without this, a direct API call
--    could set its own total_amount or discount. Runs after aaa_sanitize_* and
--    before the pricing trigger. Staff and server-side code are not affected.
create or replace function public.aaa_zz_reset_public_enquiry_amounts()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if current_user in ('anon', 'authenticated') and not public.is_staff() then
    new.total_amount        := null;
    new.booking_amount      := 0;
    new.discount_amount     := 0;
    new.discount_reason     := null;
    new.balance_due_date    := null;
    new.package_type        := 'normal';
    new.closed_reason       := null;
    new.follow_up_at        := null;
    new.follow_up_time      := null;
    new.last_contact_outcome := null;
    new.last_contact_notes  := null;
    new.last_contact_at     := null;
  end if;
  return new;
end;
$function$;

drop trigger if exists aaa_zz_reset_public_enquiry_amounts on public.enquiries;
create trigger aaa_zz_reset_public_enquiry_amounts
  before insert on public.enquiries
  for each row execute function public.aaa_zz_reset_public_enquiry_amounts();


-- 3. Internal game functions must not be callable from the browser. Repeated here
--    because migrations run after lock_internal_functions.sql may add new ones.
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.prosecdef
       and (p.proname like '\_ya\_%' or p.proname like '\_ft\_%' or p.proname like '\_sw\_%')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';

commit;
