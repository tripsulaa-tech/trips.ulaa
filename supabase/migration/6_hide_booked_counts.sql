-- Run this AFTER 5_trip_availability.sql AND after the new code is deployed.

-- Visitors: every column except seats_booked and trip_finance.
do $$
declare
  cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'upcoming_trips'
    and column_name not in ('trip_finance', 'seats_booked');

  revoke select on table public.upcoming_trips from anon;
  execute format('grant select (%s) on table public.upcoming_trips to anon', cols);

  if exists (select 1 from pg_publication_tables
             where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'upcoming_trips') then
    execute 'alter publication supabase_realtime drop table public.upcoming_trips';
    execute format('alter publication supabase_realtime add table public.upcoming_trips (%s)', cols);
  end if;
end $$;

-- Signed-in customers must not read the table directly either. Admin and sales keep their own policies.
alter policy "Public read upcoming trips" on public.upcoming_trips to anon;

-- Early-bird counts: staff only.
revoke execute on function public.early_bird_seats_taken(uuid, uuid) from public, anon, authenticated;

create or replace function public.get_early_bird_seats_taken()
returns table (trip_id uuid, taken_count integer)
language sql stable security definer set search_path = public
as $$
  select t.id, public.early_bird_seats_taken(t.id)
    from public.upcoming_trips t
   where t.early_bird_seats > 0
     and public.is_staff();
$$;

-- Check (signed out, this must fail with "permission denied"):
--   GET /rest/v1/upcoming_trips?select=seats_booked
