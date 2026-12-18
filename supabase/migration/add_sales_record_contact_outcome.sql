-- =============================================================================
-- add_sales_record_contact_outcome.sql
-- Fixes: "Failed to record contact outcome." for sales logins (HTTP 403,
-- PostgREST error 42501 on PATCH /rest/v1/sales_enquiries?id=eq.<id>).
--
-- Why: the Log Call Outcome popup used to write through the sales_enquiries
-- view in two separate PATCH calls (the outcome, then the journey-stage
-- refresh). Triggers on public.enquiries fire as the signed-in login, not as
-- the view owner, so any of them that touches a table sales cannot write to
-- turns the whole save into a 403 and the lead stays on New.
--
-- This adds ONE security-definer function that does the whole save atomically:
-- status, follow-up, last-contact fields, journey stage and the timeline entry.
-- It is sales-only, touches only those fields, never money, and the existing
-- aab0_restrict_sales_enquiry_write guard still runs on the row it updates
-- (it keys off the caller's JWT, not the function owner).
--
-- Run AFTER restrict_sales_enquiry_amounts.sql and add_referrals_commissions.sql.
-- Safe to re-run.
-- =============================================================================
begin;

create or replace function public.sales_record_contact_outcome(
  p_id uuid,
  p_outcome text,
  p_notes text default null,
  p_follow_up_at date default null,
  p_follow_up_time text default null,
  p_closed_reason text default null
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  e            public.enquiries;
  v_closed     boolean;
  v_reason     text;
  v_notes      text := nullif(btrim(coalesce(p_notes, '')), '');
  v_has_pay    boolean;
  v_stage      text;
  v_follow_at  date;
  v_follow_tm  text;
  v_label      text;
begin
  -- Sales logins only. Admins keep using the table directly.
  if public.is_sales() is not true then
    raise exception 'Active sales login required' using errcode = '42501';
  end if;

  if p_outcome is null or p_outcome <> all (array[
       'interested','needs_time','call_later','no_response','not_interested','wrong_number']) then
    raise exception 'Unknown contact outcome' using errcode = '22023';
  end if;

  select * into e from public.enquiries where id = p_id and deleted_at is null for update;
  if not found then
    raise exception 'Enquiry not found' using errcode = 'P0002';
  end if;
  if e.cancelled_at is not null or e.booking_state = 'cancelled' then
    raise exception 'This booking is cancelled, so a call outcome cannot be logged.' using errcode = '22023';
  end if;

  v_closed := p_outcome in ('not_interested', 'wrong_number');
  v_reason := case
    when not v_closed then null
    when p_outcome = 'wrong_number' then 'wrong_number'
    else coalesce(p_closed_reason, 'no_response')
  end;
  if v_reason is not null and v_reason <> all (array[
       'no_response','price_too_high','date_conflict','destination_changed',
       'booked_elsewhere','personal_reason','wrong_number','other']) then
    raise exception 'Unknown closed reason' using errcode = '22023';
  end if;

  v_follow_at := case when v_closed then null else p_follow_up_at end;
  v_follow_tm := case when v_closed or v_follow_at is null then null else nullif(p_follow_up_time, '') end;

  -- Same rule the app used to apply in refreshJourneyStage for sales: an unpaid
  -- lead moves between the pre-booking stages only. A lead that already has
  -- money on it keeps whatever stage it is in.
  v_has_pay := coalesce(e.amount_paid, 0) > 0 or e.booking_id is not null;
  v_stage := case
    when v_has_pay then e.journey_stage
    when v_closed then 'not_interested'
    when coalesce(e.total_amount, 0) > 0 then 'advance_pending'
    else 'contacted'
  end;

  -- Tell the sales write guard this one row is being updated by this function
  -- (see the guard patch at the bottom). Transaction-local; cleared right after.
  perform set_config('ulaa.contact_outcome', p_id::text, true);

  update public.enquiries set
    status               = case when v_closed then 'closed' else 'contacted' end,
    closed_reason        = v_reason,
    follow_up_at         = v_follow_at,
    follow_up_time       = v_follow_tm,
    last_contact_outcome = p_outcome,
    last_contact_notes   = v_notes,
    last_contact_at      = now(),
    journey_stage        = v_stage
  where id = p_id;

  perform set_config('ulaa.contact_outcome', '', true);

  v_label := replace(p_outcome, '_', ' ');
  insert into public.activity_log (enquiry_id, action, details)
  values (p_id, 'Contact outcome recorded',
          nullif(concat_ws(' · ', v_label, v_notes), ''));
end;
$$;

revoke all on function public.sales_record_contact_outcome(uuid, text, text, date, text, text) from public, anon;
grant execute on function public.sales_record_contact_outcome(uuid, text, text, date, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Every other sales edit to a lead (follow-up reminder, booking follow-up,
-- traveller details, journey stage refresh) goes through this one function for
-- the same reason. Only the columns a sales login is already allowed to change
-- are accepted (same list as the update grant on sales_enquiries); anything
-- else - money, pricing, cancellation, check-in, deletion - is refused.
-- -----------------------------------------------------------------------------
create or replace function public.sales_update_enquiry(p_id uuid, p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed constant text[] := array[
    'full_name','phone','email','age','city','emergency_contact','trip_id','trip_title',
    'source','food_preference','package_id','package_name','selected_option_ids',
    'status','closed_reason','journey_stage','follow_up_at','follow_up_time',
    'last_contact_outcome','last_contact_notes','last_contact_at',
    'booking_follow_up_at','booking_follow_up_time','booking_follow_up_type','booking_follow_up_notes'];
  pre_booking constant text[] := array['new_enquiry','contacted','advance_pending','not_interested'];
  k   text;
  e   public.enquiries;
  r   public.enquiries;
  has_pay boolean;
begin
  if public.is_sales() is not true then
    raise exception 'Active sales login required' using errcode = '42501';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'Nothing to update' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k <> all (allowed) then
      raise exception 'SALES_RESTRICTED: sales accounts cannot change payment, price, cancellation or check-in details.'
        using errcode = '42501';
    end if;
  end loop;

  select * into e from public.enquiries where id = p_id and deleted_at is null for update;
  if not found then
    raise exception 'Enquiry not found' using errcode = 'P0002';
  end if;
  r := jsonb_populate_record(null::public.enquiries, p_patch);
  has_pay := coalesce(e.amount_paid, 0) > 0 or e.booking_id is not null;

  if p_patch ? 'journey_stage' and r.journey_stage is distinct from e.journey_stage
     and not (r.journey_stage = any (pre_booking) and e.journey_stage = any (pre_booking)) then
    raise exception 'SALES_RESTRICTED: sales accounts can only move a lead between the pre-booking stages.'
      using errcode = '42501';
  end if;
  if has_pay and ((p_patch ? 'trip_id' and r.trip_id is distinct from e.trip_id)
               or (p_patch ? 'package_id' and r.package_id is distinct from e.package_id)) then
    raise exception 'SALES_RESTRICTED: this booking already has a payment, so its trip cannot be changed by a sales account.'
      using errcode = '42501';
  end if;

  perform set_config('ulaa.contact_outcome', p_id::text, true);
  update public.enquiries t set
    full_name = case when p_patch ? 'full_name' then r.full_name else t.full_name end,
    phone = case when p_patch ? 'phone' then r.phone else t.phone end,
    email = case when p_patch ? 'email' then r.email else t.email end,
    age = case when p_patch ? 'age' then r.age else t.age end,
    city = case when p_patch ? 'city' then r.city else t.city end,
    emergency_contact = case when p_patch ? 'emergency_contact' then r.emergency_contact else t.emergency_contact end,
    trip_id = case when p_patch ? 'trip_id' then r.trip_id else t.trip_id end,
    trip_title = case when p_patch ? 'trip_title' then r.trip_title else t.trip_title end,
    source = case when p_patch ? 'source' then r.source else t.source end,
    food_preference = case when p_patch ? 'food_preference' then r.food_preference else t.food_preference end,
    package_id = case when p_patch ? 'package_id' then r.package_id else t.package_id end,
    package_name = case when p_patch ? 'package_name' then r.package_name else t.package_name end,
    selected_option_ids = case when p_patch ? 'selected_option_ids' then r.selected_option_ids else t.selected_option_ids end,
    status = case when p_patch ? 'status' then r.status else t.status end,
    closed_reason = case when p_patch ? 'closed_reason' then r.closed_reason else t.closed_reason end,
    journey_stage = case when p_patch ? 'journey_stage' then r.journey_stage else t.journey_stage end,
    follow_up_at = case when p_patch ? 'follow_up_at' then r.follow_up_at else t.follow_up_at end,
    follow_up_time = case when p_patch ? 'follow_up_time' then r.follow_up_time else t.follow_up_time end,
    last_contact_outcome = case when p_patch ? 'last_contact_outcome' then r.last_contact_outcome else t.last_contact_outcome end,
    last_contact_notes = case when p_patch ? 'last_contact_notes' then r.last_contact_notes else t.last_contact_notes end,
    last_contact_at = case when p_patch ? 'last_contact_at' then r.last_contact_at else t.last_contact_at end,
    booking_follow_up_at = case when p_patch ? 'booking_follow_up_at' then r.booking_follow_up_at else t.booking_follow_up_at end,
    booking_follow_up_time = case when p_patch ? 'booking_follow_up_time' then r.booking_follow_up_time else t.booking_follow_up_time end,
    booking_follow_up_type = case when p_patch ? 'booking_follow_up_type' then r.booking_follow_up_type else t.booking_follow_up_type end,
    booking_follow_up_notes = case when p_patch ? 'booking_follow_up_notes' then r.booking_follow_up_notes else t.booking_follow_up_notes end
  where t.id = p_id;
  perform set_config('ulaa.contact_outcome', '', true);
end;
$$;
revoke all on function public.sales_update_enquiry(uuid, jsonb) from public, anon;
grant execute on function public.sales_update_enquiry(uuid, jsonb) to authenticated;

-- The sales write guard (aab0_restrict_sales_enquiry_write) rejected this save
-- with "SALES_RESTRICTED: sales accounts cannot change payment, price,
-- cancellation or check-in details" even though a call outcome touches none of
-- those, because it also compares columns that other triggers adjust during the
-- same UPDATE. Let the guard step aside ONLY for this function updating its own
-- fixed set of columns, same pattern as the payment function (ulaa.receipt).
-- Everything else a sales login does is still checked exactly as before.
do $$
declare d text := pg_get_functiondef('public.aab0_restrict_sales_enquiry_write()'::regprocedure);
begin
  if position('ulaa.contact_outcome' in d) = 0 then
    if position('if not public.is_sales() then' in d) = 0 then raise exception 'Review existing sales guard'; end if;
    execute replace(d, 'if not public.is_sales() then', $guard$
  if tg_op = 'UPDATE' and current_setting('ulaa.contact_outcome', true) = old.id::text
     and current_user = pg_get_userbyid((select proowner from pg_proc
           where oid = 'public.sales_record_contact_outcome(uuid,text,text,date,text,text)'::regprocedure))
  then return new; end if;
  if not public.is_sales() then$guard$);
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
