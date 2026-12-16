-- =============================================================================
-- add_sales_role.sql  —  a restricted "Sales" admin user
-- =============================================================================
-- WHAT THIS ADDS
--   A second kind of admin-panel login, "sales", for the person hired to bring
--   in customers and handle enquiries. A sales user can:
--     * see the dashboard, upcoming trips (read-only) and the waitlist
--     * see every enquiry, log new ones (walk-in / WhatsApp / phone / Instagram)
--     * fix contact details, record contact outcomes, set follow-ups, mark a
--       lead "not interested" / reopen it, and work the waitlist
--   A sales user can NOT:
--     * record payments, invoices, refunds, discounts or change any price
--     * cancel, delete, check in, mark no-show or complete a booking
--     * touch trips, albums, finance, reports, travellers, website content,
--       branding, games, travel cards, trip leaders, or Just Jini
--
--   This is enforced HERE, in the database (row-level security + a trigger),
--   not only by hiding buttons in the UI — a sales login that calls the API
--   directly gets the same limits.
--
-- HOW IT WORKS
--   public.admins gets a `role` column ('admin' | 'sales', default 'admin', so
--   every existing admin is untouched).
--     is_admin()  -> role = 'admin' only   (every existing policy keeps working
--                    and now automatically EXCLUDES sales)
--     is_sales()  -> role = 'sales'
--     is_staff()  -> either role
--     admin_role()-> 'admin' | 'sales' | null, used by the front end
--   Sales gets extra, additive policies on just the tables listed in step 5.
--
-- ORDER OF DEPLOYMENT
--   1. Run add_admin_mfa_step2_enforce.sql first if you haven't (this file
--      keeps whatever MFA setting is live: if is_admin() already demands an
--      authenticator code, so do admins; sales never need it).
--   2. Run THIS file.
--   3. Deploy the front end.
--   4. Create the sales login (see step 7 at the bottom).
--   Safe to re-run.
--
-- DO NOT run add_admin_mfa_step2_enforce.sql AFTER this file: it would reset
-- is_admin() to "anyone on the admins list", which includes sales. That file
-- now refuses to run once the role column exists.
-- =============================================================================


-- add_salespeople.sql tightens is_sales(); re-running this file would undo it.
do $$
begin
  if to_regclass('public.salespeople') is not null then
    raise exception 'add_salespeople.sql has already been applied: do not re-run add_sales_role.sql.';
  end if;
end $$;


-- -----------------------------------------------------------------------------
-- 1. Role column
-- -----------------------------------------------------------------------------
alter table public.admins
  add column if not exists role text not null default 'admin';

alter table public.admins drop constraint if exists admins_role_check;
alter table public.admins
  add constraint admins_role_check check (role in ('admin', 'sales'));


-- -----------------------------------------------------------------------------
-- 2. Role helpers
-- -----------------------------------------------------------------------------
-- Remember whether the database already requires a second factor, so this
-- migration never switches MFA enforcement on or off by accident. Detected
-- once from the live is_admin(); kept as-is on later runs.
do $$
declare
  req boolean;
begin
  if to_regprocedure('public.staff_mfa_required()') is not null then
    req := public.staff_mfa_required();
  else
    req := coalesce(pg_get_functiondef('public.is_admin()'::regprocedure) ilike '%aal2%', false);
  end if;
  execute format(
    'create or replace function public.staff_mfa_required() returns boolean language sql immutable as $f$ select %L::boolean $f$',
    req::text
  );
end $$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid() and role = 'admin')
     and (not public.staff_mfa_required() or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2');
$$;

-- Sales logins use email + password only: no authenticator code is asked for or
-- required. Only full admins need the second factor.
create or replace function public.is_sales()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid() and role = 'sales');
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_sales();
$$;

-- For the front end: which kind of login is this? Deliberately does NOT look at
-- the authenticator level, because the sign-in screen asks it before the code
-- has been entered (same reason is_admin_allowlisted() exists).
create or replace function public.admin_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.admins where user_id = auth.uid();
$$;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_sales() to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
revoke execute on function public.admin_role() from public, anon;
grant execute on function public.admin_role() to authenticated;
-- is_admin_allowlisted() is intentionally unchanged: it answers "is this
-- account on the list at all?", which is true for both roles.


-- -----------------------------------------------------------------------------
-- 3. Public-insert guards must let sales through too (they log enquiries by
--    hand). The sales-specific clamping happens in step 4.
-- -----------------------------------------------------------------------------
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

create or replace function public.aab_rate_limit_public_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  recent integer;
begin
  if public.is_staff() then
    return new;
  end if;

  execute format(
    'select count(*) from public.%I
      where created_at > now() - interval ''10 minutes''
        and (lower(email) = lower($1)
             or regexp_replace(phone, ''\D'', '''', ''g'') = regexp_replace($2, ''\D'', '''', ''g''))',
    tg_table_name)
  into recent
  using new.email, new.phone;

  if recent >= 25 then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  return new;
end;
$function$;


-- -----------------------------------------------------------------------------
-- 4. Sales can never write money / lifecycle columns on an enquiry
--    RLS decides which ROWS a sales user can update; it can't limit COLUMNS,
--    so this trigger does. It only acts for sales: admins and the public form
--    are unaffected. Named "aab0_" so it runs before the pricing trigger and
--    sees exactly what the client sent.
-- -----------------------------------------------------------------------------
create or replace function public.aab0_restrict_sales_enquiry_write()
returns trigger
language plpgsql
as $function$
declare
  pre_booking constant text[] := array['new_enquiry', 'contacted', 'advance_pending', 'not_interested'];
  -- Moving an UNPAID lead to another trip/package re-quotes it, so the quoted
  -- price and tier are allowed to follow. Nothing else about money may change.
  requote boolean;
begin
  if not public.is_sales() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- A sales-logged enquiry always starts unpaid and unpriced-by-hand; the
    -- pricing trigger quotes it at the trip's current price.
    new.amount_paid             := 0;
    new.is_paid                 := false;
    new.bypass_capacity_check   := false;
    new.booking_id              := null;
    new.booking_status          := null;
    new.booking_state           := 'active';
    new.booking_amount          := 0;
    new.balance_due_date        := null;
    new.cancelled_at            := null;
    new.deleted_at              := null;
    new.checked_in_at           := null;
    new.is_no_show              := false;
    new.refund_amount           := 0;
    new.suggested_refund_amount := null;
    new.third_party_charges     := null;
    new.total_amount            := null;
    new.discount_amount         := 0;
    new.discount_reason         := null;
    if new.journey_stage is null or not (new.journey_stage = any (pre_booking)) then
      new.journey_stage := 'new_enquiry';
    end if;
    return new;
  end if;

  requote := coalesce(old.amount_paid, 0) <= 0 and old.booking_id is null
             and (new.trip_id is distinct from old.trip_id or new.package_id is distinct from old.package_id);

  -- UPDATE: money and lifecycle columns are read-only for sales.
  if new.amount_paid             is distinct from old.amount_paid
  or new.is_paid                 is distinct from old.is_paid
  or (not requote and new.total_amount is distinct from old.total_amount)
  or (not requote and new.package_type is distinct from old.package_type)
  or new.booking_amount          is distinct from old.booking_amount
  or new.balance_due_date        is distinct from old.balance_due_date
  or new.discount_amount         is distinct from old.discount_amount
  or new.discount_reason         is distinct from old.discount_reason
  or new.refund_amount           is distinct from old.refund_amount
  or new.suggested_refund_amount is distinct from old.suggested_refund_amount
  or new.third_party_charges     is distinct from old.third_party_charges
  or new.booking_id              is distinct from old.booking_id
  or new.booking_status          is distinct from old.booking_status
  or new.booking_state           is distinct from old.booking_state
  or new.cancelled_at            is distinct from old.cancelled_at
  or new.deleted_at              is distinct from old.deleted_at
  or new.checked_in_at           is distinct from old.checked_in_at
  or new.is_no_show              is distinct from old.is_no_show
  or new.bypass_capacity_check   is distinct from old.bypass_capacity_check
  then
    raise exception 'SALES_RESTRICTED: sales accounts cannot change payment, price, cancellation or check-in details.'
      using errcode = '42501';
  end if;

  -- Sales may move a lead between the pre-booking stages only.
  if new.journey_stage is distinct from old.journey_stage
     and not (new.journey_stage = any (pre_booking) and old.journey_stage = any (pre_booking)) then
    raise exception 'SALES_RESTRICTED: sales accounts can only move a lead between the pre-booking stages.'
      using errcode = '42501';
  end if;

  -- Once money has landed (or a booking id exists) the trip and package are
  -- part of the booking, so sales can't re-point it at a different trip.
  if (coalesce(old.amount_paid, 0) > 0 or old.booking_id is not null)
     and (new.trip_id is distinct from old.trip_id
          or new.package_id is distinct from old.package_id) then
    raise exception 'SALES_RESTRICTED: this booking already has a payment, so its trip cannot be changed by a sales account.'
      using errcode = '42501';
  end if;

  return new;
end;
$function$;

drop trigger if exists aab0_restrict_sales_enquiry_write on public.enquiries;
create trigger aab0_restrict_sales_enquiry_write
  before insert or update on public.enquiries
  for each row execute function public.aab0_restrict_sales_enquiry_write();


-- -----------------------------------------------------------------------------
-- Known limit: when a sales user re-points an unpaid lead at another trip, the
-- database accepts whatever total_amount the app sends with it (it can't know
-- the group size / child fares). Discounts and payments stay locked, and the
-- change shows in the activity log.
--
-- 5. What sales may touch (additive: these OR with the admin policies)
--    No delete policy anywhere, no access to payments, invoices, finance
--    snapshots, travel cards, site content, etc.
-- -----------------------------------------------------------------------------

-- enquiries: read and update live rows. (Inserts already pass through the
-- public insert policy; step 4 clamps what a sales insert can carry.)
drop policy if exists "Sales read enquiries" on public.enquiries;
create policy "Sales read enquiries" on public.enquiries
  for select using (public.is_sales() and deleted_at is null);

drop policy if exists "Sales update enquiries" on public.enquiries;
create policy "Sales update enquiries" on public.enquiries
  for update using (public.is_sales() and deleted_at is null)
  with check (public.is_sales() and deleted_at is null);

-- waitlist: read and update status (no delete).
drop policy if exists "Sales read waitlist" on public.waitlist;
create policy "Sales read waitlist" on public.waitlist
  for select using (public.is_sales());

drop policy if exists "Sales update waitlist" on public.waitlist;
create policy "Sales update waitlist" on public.waitlist
  for update using (public.is_sales()) with check (public.is_sales());

-- trips: read-only, including drafts and finished trips, so enquiries always
-- resolve to a trip name and seat counts.
drop policy if exists "Sales read upcoming trips" on public.upcoming_trips;
create policy "Sales read upcoming trips" on public.upcoming_trips
  for select using (public.is_sales());

drop policy if exists "Sales read completed trips" on public.completed_trips;
create policy "Sales read completed trips" on public.completed_trips
  for select using (public.is_sales());

-- activity timeline: read, and append entries (append-only, as for admins).
drop policy if exists "Sales read activity log" on public.activity_log;
create policy "Sales read activity log" on public.activity_log
  for select using (public.is_sales());

drop policy if exists "Sales insert activity log" on public.activity_log;
create policy "Sales insert activity log" on public.activity_log
  for insert with check (public.is_sales());

-- in-app notifications (new enquiry, waitlist, follow-up due, seat freed):
-- read and mark as read.
drop policy if exists "Sales read notifications" on public.notifications;
create policy "Sales read notifications" on public.notifications
  for select using (public.is_sales());

drop policy if exists "Sales update notifications" on public.notifications;
create policy "Sales update notifications" on public.notifications
  for update using (public.is_sales()) with check (public.is_sales());


-- -----------------------------------------------------------------------------
-- 6. Sweep: any policy that still says auth.role() = 'authenticated' would let
--    a sales login through (anyone signed in passes it). The original hardening
--    migration rewrote the ones that existed then; this catches tables added
--    since (creator tools, invoice generator, travel cards, ...) so they stay
--    admin-only.
-- -----------------------------------------------------------------------------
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


-- -----------------------------------------------------------------------------
-- 7. Creating the sales login
--    a) Supabase -> Authentication -> Users -> Add user (email + password).
--    b) Then run, with their email:
--
--       insert into public.admins (user_id, role)
--       select id, 'sales' from auth.users where email = 'sales@example.com'
--       on conflict (user_id) do update set role = 'sales';
--
--    c) They sign in at /admin with just that email and password (no
--       authenticator app). Give them a strong, unique password.
--
--    To remove their access:   delete from public.admins where user_id = (select id from auth.users where email = 'sales@example.com');
--    To make someone a full admin again:  update public.admins set role = 'admin' where user_id = ...;
--
-- 8. Quick check (should list every admin with the right role):
--       select u.email, a.role from public.admins a join auth.users u on u.id = a.user_id;
-- -----------------------------------------------------------------------------
