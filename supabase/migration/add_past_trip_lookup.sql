-- Old shared links: once a trip starts it is hidden from upcoming_trips and its album
-- may not be published yet, so the public page cannot tell it apart from a bad link.
-- This returns only basic, public facts about a trip that has already started.
create or replace function public.get_past_trip(p_slug text)
returns table (slug text, title text, cover_image text, start_date date, end_date date, has_album boolean)
language sql
stable
security definer
set search_path = public
as $function$
  select p_slug,
         coalesce(c.title, u.title),
         coalesce(c.cover_image, u.cover_image),
         coalesce(u.start_date::date, c.trip_date::date),
         u.end_date::date,
         coalesce(c.is_published, false)
    from (select 1) one
    left join public.completed_trips c on c.slug = p_slug
    left join public.upcoming_trips u
      on u.slug = p_slug and u.start_date::date <= (now() at time zone 'Asia/Kolkata')::date
   where c.id is not null or u.id is not null
   limit 1;
$function$;

revoke all on function public.get_past_trip(text) from public;
grant execute on function public.get_past_trip(text) to anon, authenticated;
