-- =============================================================================
-- add_admin_accounts_and_change_requests.sql
-- =============================================================================
-- WHY: two admin pages. "Accounts" lists customers who signed in on the website, and
-- "Change requests" is the inbox for details customers ask to change on a booking
-- (written by request_booking_change in add_customer_profile.sql, run that one first).
--
-- SAFETY:
--   * Every function checks public.is_admin() and raises otherwise (sales logins are refused).
--   * EXECUTE is revoked from anon / public; only signed-in users can call, and then only admins pass.
--   * Staff logins (admins, salespeople) are left out of the Accounts list.
--   * The only write is admin_resolve_change_request. It changes the one booking row the request
--     names (name / phone / email / emergency contact / city) and only when the admin chose "Apply".
-- Safe to re-run.
-- =============================================================================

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
    elsif r.field = 'city' then
      update public.enquiries set city = r.new_value where id = r.enquiry_id;
    else
      raise exception 'This kind of change has to be made by hand';
    end if;
  end if;

  update public.customer_change_requests set status = p_status where id = p_id;
  return true;
end;
$function$;

revoke all on function public.admin_list_customer_accounts() from public, anon;
revoke all on function public.admin_list_change_requests(text) from public, anon;
revoke all on function public.admin_resolve_change_request(uuid, text, boolean) from public, anon;
grant execute on function public.admin_list_customer_accounts() to authenticated;
grant execute on function public.admin_list_change_requests(text) to authenticated;
grant execute on function public.admin_resolve_change_request(uuid, text, boolean) to authenticated;
