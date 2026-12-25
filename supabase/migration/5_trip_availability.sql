-- Run this BEFORE deploying the matching code. Safe to run while the old site is live.

-- Public yes/no availability. No counts leave the database.
create or replace function public.get_trip_availability()
returns table (trip_id uuid, sold_out boolean, early_bird_open boolean)
language sql stable security definer set search_path = public
as $$
  select t.id,
         t.total_seats is not null
           and t.total_seats - coalesce(t.seats_booked, 0) - coalesce(w.reserved_count, 0) <= 0,
         coalesce(t.early_bird_seats, 0) > 0
           and public.early_bird_seats_taken(t.id) < t.early_bird_seats
    from public.upcoming_trips t
    left join public.get_waitlist_reserved_counts() w on w.trip_id = t.id
   where t.status in ('coming_soon', 'published');
$$;
grant execute on function public.get_trip_availability() to anon, authenticated;

-- Same capacity check as before, but it now runs with its own rights (visitors will no longer
-- be able to read seats_booked) and its error no longer says how many seats are left.
create or replace function public.enforce_enquiry_capacity_or_waitlist()
returns trigger
language plpgsql security definer set search_path = public
as $function$
declare
  v_seats_booked int;
  v_total_seats int;
begin
  if new.trip_id is null
     or new.cancelled_at is not null
     or coalesce(new.bypass_capacity_check, false)
     or (new.group_seq is not null and new.group_seq > 1) then
    return new;
  end if;

  select seats_booked, total_seats into v_seats_booked, v_total_seats
    from public.upcoming_trips
   where id = new.trip_id
     for update;

  if v_total_seats is null then
    return new;
  end if;

  if coalesce(new.group_size, 1) > greatest(v_total_seats - coalesce(v_seats_booked, 0), 0) then
    raise exception 'SEATS_UNAVAILABLE: not enough seats left for this request.';
  end if;

  return new;
end;
$function$;

-- The pricing trigger counts early-bird seats, so it needs its own rights before 6 locks that down.
alter function public.set_enquiry_active_price() security definer;
alter function public.set_enquiry_active_price() set search_path = public;
