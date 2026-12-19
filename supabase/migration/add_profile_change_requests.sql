-- =============================================================================
-- add_profile_change_requests.sql
-- =============================================================================
-- WHY: a customer who has just signed in and has NOT travelled yet (no booking) could save their
-- contact details on the account page, but "Request change" never reached the admin: the only RPC,
-- request_booking_changes(...), refuses anything that is not tied to one of their own bookings.
--   * request_profile_changes(p_changes, p_note) files the edited details with NO booking attached
--     (enquiry_id = null) and raises ONE admin notification, so the request shows up under
--     Admin > Change requests like every other request.
--   * Re-sending replaces the customer's still-open profile-level request for the same field,
--     so tapping the button twice never piles up duplicates.
--   * admin_list_change_requests now also names those customers (account name / name they typed)
--     and always returns their email, even when there is no enquiry to read it from.
-- SAFETY: unchanged. A request is only a note for staff. Nothing is written to any booking; an admin can
-- only "Mark done" or "Reject" a request that has no booking (Apply needs a booking).
-- Run after add_contact_change_requests.sql. Safe to re-run.
-- =============================================================================

create or replace function public.request_profile_changes(
  p_changes jsonb,
  p_note    text default null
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
  v_meta   text;
  v_ch     jsonb;
  v_field  text;
  v_val    text;
  v_count  integer := 0;
  v_who    text;
  v_fields text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  select lower(btrim(u.email)),
         coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name')
    into v_email, v_meta
    from auth.users u
   where u.id = v_uid and u.email is not null and u.email_confirmed_at is not null;
  if v_email is null then raise exception 'Email not confirmed'; end if;

  if p_changes is null or jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) = 0 then raise exception 'Nothing to change'; end if;
  if jsonb_array_length(p_changes) > 6 then raise exception 'Too many changes'; end if;

  if (select count(*) from public.customer_change_requests where user_id = v_uid and status = 'open') > 60 then
    raise exception 'Too many open requests';
  end if;

  for v_ch in select * from jsonb_array_elements(p_changes) loop
    v_field := v_ch ->> 'field';
    v_val   := left(btrim(coalesce(v_ch ->> 'value', '')), 300);
    if v_field not in ('name','phone','email','emergency_contact','city','age') then raise exception 'Invalid field'; end if;
    if v_val = '' then raise exception 'Empty value'; end if;
    if v_field = 'name' then v_who := v_val; end if;

    -- A newer request for the same detail replaces the older, still-open, booking-less one.
    delete from public.customer_change_requests
     where user_id = v_uid and enquiry_id is null and status = 'open' and field = v_field;

    insert into public.customer_change_requests (user_id, enquiry_id, booking_id, field, new_value, note)
    values (v_uid, null, null, v_field, v_val, left(nullif(btrim(coalesce(p_note, '')), ''), 500));
    v_count := v_count + 1;
  end loop;

  select string_agg(distinct f ->> 'field', ', ') into v_fields from jsonb_array_elements(p_changes) f;
  insert into public.notifications (type, title, body, link)
  values ('enquiry', 'Customer change request',
          coalesce(v_who, v_meta, v_email) || ' · new account, no booking yet · asked to update: ' || replace(v_fields, '_', ' '),
          '/admin/change-requests');
  return v_count;
end;
$function$;

revoke all on function public.request_profile_changes(jsonb, text) from public, anon;
grant execute on function public.request_profile_changes(jsonb, text) to authenticated;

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
                 'customer_name', coalesce(
                                    e.full_name,
                                    (select n.new_value from public.customer_change_requests n
                                      where n.user_id = r.user_id and n.enquiry_id is null and n.field = 'name'
                                      order by n.created_at desc limit 1),
                                    u.raw_user_meta_data ->> 'full_name',
                                    u.raw_user_meta_data ->> 'name'),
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

revoke all on function public.admin_list_change_requests(text) from public, anon;
grant execute on function public.admin_list_change_requests(text) to authenticated;
