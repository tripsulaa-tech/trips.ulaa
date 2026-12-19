-- =============================================================================
-- add_contact_change_requests.sql
-- =============================================================================
-- WHY: the account Profile page now sends a customer's edited details (name, age, city, phone, email,
-- emergency contact) to the team in ONE tap, for one or more of their upcoming bookings, without a pop-up.
--   * customer_change_requests accepts a new field: 'age'.
--   * request_booking_changes(...) files all the changed fields at once and raises ONE admin notification
--     that names the customer, the trip(s) and what changed. All rows of one tap share the same created_at,
--     which the admin page uses to show them as a single card.
--   * admin_list_change_requests / admin_resolve_change_request understand 'age'.
--   * admin_list_customer_accounts also returns the name on their latest booking and their trips.
--   * customer_change_requests also records when a request was handled (resolved_at), whether the admin
--     applied it (applied) and whether the customer has seen the outcome (seen_at). my_change_updates()
--     lists the unseen outcomes for the signed-in customer (account badge + toast);
--     mark_my_change_updates_seen(...) clears them.
-- SAFETY: same as before. A request is only a note for staff; a booking changes only when an admin applies it.
-- Run after add_customer_profile.sql and add_admin_accounts_and_change_requests.sql. Safe to re-run.
-- =============================================================================

alter table public.customer_change_requests drop constraint if exists customer_change_requests_field_check;
alter table public.customer_change_requests
  add constraint customer_change_requests_field_check
  check (field in ('name','phone','email','emergency_contact','city','age','other'));

-- Outcome tracking. Requests already handled before this migration are marked seen so nobody gets old news.
do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'customer_change_requests' and column_name = 'seen_at') then
    alter table public.customer_change_requests
      add column resolved_at timestamptz,
      add column applied     boolean not null default false,
      add column seen_at     timestamptz;
    update public.customer_change_requests set seen_at = now(), resolved_at = coalesce(resolved_at, now()) where status <> 'open';
  end if;
end $$;

create or replace function public.request_booking_changes(
  p_enquiry_ids uuid[],
  p_changes     jsonb,
  p_note        text default null
)
returns integer
language plpgsql
volatile
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_uid    uuid := auth.uid();
  v_email  text;
  v_count  integer := 0;
  v_ch     jsonb;
  v_id     uuid;
  v_field  text;
  v_val    text;
  v_who    text;
  v_trips  text;
  v_fields text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  select lower(btrim(u.email)) into v_email
    from auth.users u
   where u.id = v_uid and u.email is not null and u.email_confirmed_at is not null;
  if v_email is null then raise exception 'Email not confirmed'; end if;

  if p_enquiry_ids is null or coalesce(array_length(p_enquiry_ids, 1), 0) = 0 then raise exception 'Choose a booking'; end if;
  if array_length(p_enquiry_ids, 1) > 10 then raise exception 'Too many bookings'; end if;
  if p_changes is null or jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) = 0 then raise exception 'Nothing to change'; end if;
  if jsonb_array_length(p_changes) > 6 then raise exception 'Too many changes'; end if;

  if (select count(*) from public.customer_change_requests where user_id = v_uid and status = 'open')
     + jsonb_array_length(p_changes) * array_length(p_enquiry_ids, 1) > 60 then
    raise exception 'Too many open requests';
  end if;

  -- Only bookings under the caller's own verified email.
  select string_agg(distinct coalesce(e.trip_title, 'a trip'), ', '),
         min(e.full_name)
    into v_trips, v_who
    from public.enquiries e
   where e.id = any (p_enquiry_ids)
     and lower(btrim(e.email)) = v_email
     and e.deleted_at is null
     and e.booking_id is not null;
  if v_trips is null then raise exception 'Booking not found'; end if;

  foreach v_id in array p_enquiry_ids loop
    if not exists (select 1 from public.enquiries e
                    where e.id = v_id and lower(btrim(e.email)) = v_email
                      and e.deleted_at is null and e.booking_id is not null) then
      raise exception 'Booking not found';
    end if;
    for v_ch in select * from jsonb_array_elements(p_changes) loop
      v_field := v_ch ->> 'field';
      v_val   := left(btrim(coalesce(v_ch ->> 'value', '')), 300);
      if v_field not in ('name','phone','email','emergency_contact','city','age') then raise exception 'Invalid field'; end if;
      if v_val = '' then raise exception 'Empty value'; end if;
      insert into public.customer_change_requests (user_id, enquiry_id, booking_id, field, new_value, note)
      select v_uid, e.id, e.booking_id, v_field, v_val, left(nullif(btrim(coalesce(p_note, '')), ''), 500)
        from public.enquiries e where e.id = v_id;
      v_count := v_count + 1;
    end loop;
  end loop;

  select string_agg(distinct f ->> 'field', ', ') into v_fields from jsonb_array_elements(p_changes) f;
  insert into public.notifications (type, title, body, link)
  values ('enquiry', 'Customer change request',
          coalesce(v_who, 'A customer') || ' · ' || v_trips || ' asked to change: ' || replace(v_fields, '_', ' '),
          '/admin/change-requests');
  return v_count;
end;
$function$;

revoke all on function public.request_booking_changes(uuid[], jsonb, text) from public, anon;
grant execute on function public.request_booking_changes(uuid[], jsonb, text) to authenticated;

create or replace function public.admin_list_customer_accounts()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'auth'
as $function$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return coalesce((
    select jsonb_agg(t.x order by t.created desc)
      from (
        select u.created_at as created,
               jsonb_build_object(
                 'user_id', u.id,
                 'email', u.email,
                 'full_name', coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
                 'provider', coalesce(u.raw_app_meta_data ->> 'provider', 'email'),
                 'created_at', u.created_at,
                 'last_sign_in_at', u.last_sign_in_at,
                 'confirmed', u.email_confirmed_at is not null,
                 'booking_count', (select count(*) from public.enquiries e
                                    where lower(btrim(e.email)) = lower(btrim(u.email))
                                      and e.deleted_at is null and e.booking_id is not null),
                 'enquiry_count', (select count(*) from public.enquiries e
                                    where lower(btrim(e.email)) = lower(btrim(u.email))
                                      and e.deleted_at is null and e.booking_id is null),
                 'waitlist_count', (select count(*) from public.waitlist w
                                     where lower(btrim(w.email)) = lower(btrim(u.email))
                                       and w.status in ('waiting', 'notified')),
                 'amount_paid', coalesce((select sum(e.amount_paid) from public.enquiries e
                                           where lower(btrim(e.email)) = lower(btrim(u.email))
                                             and e.deleted_at is null and e.booking_id is not null), 0),
                 'booking_name', (select e.full_name from public.enquiries e
                                   where lower(btrim(e.email)) = lower(btrim(u.email))
                                     and e.deleted_at is null and e.booking_id is not null
                                   order by e.created_at desc limit 1),
                 'trips', coalesce((select jsonb_agg(jsonb_build_object('trip_title', e.trip_title, 'booking_id', e.booking_id) order by e.created_at desc)
                                      from public.enquiries e
                                     where lower(btrim(e.email)) = lower(btrim(u.email))
                                       and e.deleted_at is null and e.booking_id is not null), '[]'::jsonb),
                 'has_profile', exists (select 1 from public.customer_profiles p where p.user_id = u.id)
               ) as x
          from auth.users u
         where u.email is not null
           and not exists (select 1 from public.admins a where a.user_id = u.id)
           and not exists (select 1 from public.salespeople s where s.user_id = u.id)
         order by u.created_at desc
         limit 2000
      ) t
  ), '[]'::jsonb);
end;
$function$;

create or replace function public.admin_list_change_requests(p_status text default 'open')
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'auth'
as $function$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return coalesce((
    select jsonb_agg(t.x order by t.created desc)
      from (
        select r.created_at as created,
               jsonb_build_object(
                 'id', r.id,
                 'status', r.status,
                 'field', r.field,
                 'new_value', r.new_value,
                 'note', r.note,
                 'created_at', r.created_at,
                 'enquiry_id', r.enquiry_id,
                 'booking_id', coalesce(e.booking_id, r.booking_id),
                 'trip_title', e.trip_title,
                 'customer_name', e.full_name,
                 'customer_email', coalesce(e.email, u.email),
                 'current_value', case r.field
                                    when 'name' then e.full_name
                                    when 'phone' then e.phone
                                    when 'email' then e.email
                                    when 'emergency_contact' then e.emergency_contact
                                    when 'city' then e.city
                                    when 'age' then e.age::text
                                    else null end
               ) as x
          from public.customer_change_requests r
          left join public.enquiries e on e.id = r.enquiry_id
          left join auth.users u on u.id = r.user_id
         where (p_status is null or p_status = 'all' or r.status = p_status)
         order by r.created_at desc
         limit 500
      ) t
  ), '[]'::jsonb);
end;
$function$;

create or replace function public.admin_resolve_change_request(
  p_id     uuid,
  p_status text,
  p_apply  boolean default false
)
returns boolean
language plpgsql
volatile
security definer
set search_path to 'public', 'auth'
as $function$
declare
  r public.customer_change_requests;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_status not in ('done', 'rejected') then raise exception 'Invalid status'; end if;

  select * into r from public.customer_change_requests where id = p_id for update;
  if not found then raise exception 'Request not found'; end if;
  if r.status <> 'open' then raise exception 'Request already handled'; end if;

  if p_apply and p_status = 'done' then
    if r.enquiry_id is null then raise exception 'The booking no longer exists'; end if;
    if r.field = 'name' then
      update public.enquiries set full_name = r.new_value where id = r.enquiry_id;
    elsif r.field = 'phone' then
      update public.enquiries set phone = r.new_value where id = r.enquiry_id;
    elsif r.field = 'email' then
      update public.enquiries set email = lower(btrim(r.new_value)) where id = r.enquiry_id;
    elsif r.field = 'emergency_contact' then
      update public.enquiries set emergency_contact = r.new_value where id = r.enquiry_id;
    elsif r.field = 'age' then
      update public.enquiries
         set age = nullif(regexp_replace(r.new_value, '\D', '', 'g'), '')::int
       where id = r.enquiry_id;
    elsif r.field = 'city' then
      update public.enquiries set city = r.new_value where id = r.enquiry_id;
    else
      raise exception 'This kind of change has to be made by hand';
    end if;
  end if;

  update public.customer_change_requests
     set status = p_status, resolved_at = now(), applied = (p_apply and p_status = 'done')
   where id = p_id;
  return true;
end;
$function$;

create or replace function public.my_change_updates()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', r.id,
             'enquiry_id', r.enquiry_id,
             'field', r.field,
             'status', r.status,
             'applied', r.applied,
             'trip_title', e.trip_title,
             'resolved_at', r.resolved_at
           ) order by r.resolved_at desc)
      from public.customer_change_requests r
      left join public.enquiries e on e.id = r.enquiry_id
     where r.user_id = v_uid and r.status <> 'open' and r.seen_at is null
  ), '[]'::jsonb);
end;
$function$;

create or replace function public.mark_my_change_updates_seen(p_ids uuid[])
returns void
language plpgsql
volatile
security definer
set search_path to 'public', 'auth'
as $function$
begin
  if auth.uid() is null then return; end if;
  update public.customer_change_requests
     set seen_at = now()
   where user_id = auth.uid() and id = any (p_ids) and status <> 'open' and seen_at is null;
end;
$function$;

revoke all on function public.my_change_updates() from public, anon;
revoke all on function public.mark_my_change_updates_seen(uuid[]) from public, anon;
grant execute on function public.my_change_updates() to authenticated;
grant execute on function public.mark_my_change_updates_seen(uuid[]) to authenticated;

revoke all on function public.admin_list_customer_accounts() from public, anon;
revoke all on function public.admin_list_change_requests(text) from public, anon;
revoke all on function public.admin_resolve_change_request(uuid, text, boolean) from public, anon;
grant execute on function public.admin_list_customer_accounts() to authenticated;
grant execute on function public.admin_list_change_requests(text) to authenticated;
grant execute on function public.admin_resolve_change_request(uuid, text, boolean) to authenticated;
