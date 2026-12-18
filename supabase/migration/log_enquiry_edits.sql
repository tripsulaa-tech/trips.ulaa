-- Apply once. Safe to re-run.
-- Every edit to a traveller's details lands on the Activity Timeline, whichever screen
-- (admin, sales, bulk edit) or tool made it, with old -> new values. The database stamps
-- who did it. Money, status, follow-up, check-in and cancellation changes are already
-- written to the timeline by their own actions, so they are not repeated here.
begin;

create or replace function public.log_enquiry_edits()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o jsonb := to_jsonb(old);
  n jsonb := to_jsonb(new);
  changes text[] := '{}';
  f record;
begin
  for f in select * from (values
      ('full_name', 'Name'), ('phone', 'Phone'), ('email', 'Email'), ('age', 'Age'), ('city', 'City'),
      ('emergency_contact', 'Emergency / 2nd phone'), ('trip_title', 'Trip'), ('source', 'Source'),
      ('food_preference', 'Food Preference'), ('package_name', 'Trip Package')
    ) as t(col, label) loop
    if o -> f.col is distinct from n -> f.col then
      changes := changes || format('%s: %s → %s', f.label,
        coalesce(nullif(o ->> f.col, ''), '-'), coalesce(nullif(n ->> f.col, ''), '-'));
    end if;
  end loop;
  if array_length(changes, 1) > 0 then
    insert into public.activity_log(enquiry_id, action, details)
    values (new.id, 'Details updated', array_to_string(changes, '; '));
  end if;
  return null;
end $$;
revoke all on function public.log_enquiry_edits() from public, anon, authenticated;

drop trigger if exists zz_log_enquiry_edits on public.enquiries;
create trigger zz_log_enquiry_edits
  after update of full_name, phone, email, age, city, emergency_contact, trip_title, source, food_preference, package_name
  on public.enquiries
  for each row execute function public.log_enquiry_edits();

notify pgrst, 'reload schema';
commit;
