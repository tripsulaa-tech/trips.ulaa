-- =============================================================================
-- harden_before_customer_login.sql
-- =============================================================================
-- WHY: several older migration files in this folder still contain UNSAFE versions
-- (they trust `auth.role() = 'authenticated'`, i.e. "anyone signed in"):
--   add_enquiry_hard_delete_cascade.sql   delete_enquiry_cascade()
--   add_public_insert_privilege_guard.sql the aaa_sanitize_* insert guards
--   add_activity_log / add_creator_collaboration_tracker / add_creator_rate_calculations /
--   add_invoice_generator_records / add_travel_card_settings / add_trip_finance_snapshots /
--   add_trip_leaders                      policies
-- While only staff can sign in that is harmless. Once customers can sign up it is not:
-- a customer could delete enquiries, mark an enquiry as paid, or read admin tables.
-- Every one of those files says "safe to re-run", and re-running ANY of them silently
-- brings the unsafe version back. This script puts the safe versions back and sweeps
-- the policies again, so the result no longer depends on the order files were run in.
--
-- WHEN: run it ONCE now, and AGAIN after any future migration that adds tables,
-- policies or functions. Safe to re-run. Changes nothing for admins or sales logins.
-- It only needs the helpers that add_admin_allowlist_and_hardening.sql and
-- add_sales_role.sql already created (is_admin, is_staff).
-- =============================================================================

begin;

-- 1. Only admins may hard-delete an enquiry.
create or replace function public.delete_enquiry_cascade(p_enquiry_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_admin() then
    raise exception 'Not authorized';
  end if;

  delete from public.enquiries where id = p_enquiry_id;
end;
$function$;

grant execute on function public.delete_enquiry_cascade(uuid) to authenticated;


-- 2. Public-insert guards: anyone who is not staff (including every customer) gets the
--    trusted-only columns forced back to safe defaults.
create or replace function public.aaa_sanitize_public_enquiry_insert()
returns trigger
language plpgsql
as $function$
begin
  if not public.is_staff() then
    new.amount_paid             := 0;
    new.is_paid                 := false;
    new.bypass_capacity_check   := false;
    new.status                  := 'new';
    new.booking_status          := null;
    new.journey_stage           := 'new_enquiry';
    new.third_party_charges     := null;
    new.checked_in_at           := null;
    new.cancelled_at            := null;
    new.is_no_show              := false;
    new.refund_amount           := 0;
    new.suggested_refund_amount := null;
    new.deleted_at              := null;
    new.booking_state           := 'active';
    new.booking_id              := null;
    if new.source is distinct from 'website' then
      new.source := 'website';
    end if;
  end if;
  return new;
end;
$function$;

create or replace function public.aaa_sanitize_public_waitlist_insert()
returns trigger
language plpgsql
as $function$
begin
  if not public.is_staff() then
    new.status               := 'waiting';
    new.notified_at          := null;
    new.offer_expiry         := null;
    new.converted_enquiry_id := null;
  end if;
  return new;
end;
$function$;

drop trigger if exists aaa_sanitize_public_enquiry_insert on public.enquiries;
create trigger aaa_sanitize_public_enquiry_insert
  before insert on public.enquiries
  for each row execute function public.aaa_sanitize_public_enquiry_insert();

drop trigger if exists aaa_sanitize_public_waitlist_insert on public.waitlist;
create trigger aaa_sanitize_public_waitlist_insert
  before insert on public.waitlist
  for each row execute function public.aaa_sanitize_public_waitlist_insert();


-- 3. Sweep: rewrite any policy that still says auth.role() = 'authenticated' to is_admin().
do $$
declare
  r         record;
  new_using text;
  new_check text;
  stmt      text;
  pat       constant text := 'auth\.role\(\)\s*=\s*''authenticated''(::text)?';
begin
  for r in
    select schemaname, tablename, policyname, qual, with_check
      from pg_policies
     where schemaname in ('public', 'storage')
       and (coalesce(qual, '') ~ 'auth\.role\(\)' or coalesce(with_check, '') ~ 'auth\.role\(\)')
  loop
    new_using := regexp_replace(r.qual,       pat, 'public.is_admin()', 'g');
    new_check := regexp_replace(r.with_check, pat, 'public.is_admin()', 'g');

    stmt := format('alter policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
    if r.qual       is not null then stmt := stmt || format(' using (%s)',      new_using); end if;
    if r.with_check is not null then stmt := stmt || format(' with check (%s)', new_check); end if;

    begin
      execute stmt;
    exception when insufficient_privilege then
      raise notice 'Skipped %.% policy "%" (not allowed to alter it from here) - update it in the dashboard.',
        r.schemaname, r.tablename, r.policyname;
    end;
  end loop;
end $$;

commit;

-- Afterwards, run blocks 2 and 5 of audit_customer_login_readiness.sql again. Both must return no rows.
