-- Stores the booking form's optional "Passport" and "Leave" answers in their own columns.
-- The form still puts them at the start of the message (the new-enquiry notification reads that).
alter table public.enquiries
  add column if not exists passport_status text,
  add column if not exists leave_possible text;

create or replace function public.set_enquiry_trip_check()
returns trigger language plpgsql set search_path to 'public' as $$
declare tag text := substring(new.message from '^\[((?:Passport|Leave)[^]]*)\]');
begin
  new.passport_status := substring(tag from 'Passport: (Yes|Applying|Not yet)');
  new.leave_possible := substring(tag from 'Leave[^:,]*: (Yes|Not sure)');
  return new;
end $$;

drop trigger if exists set_enquiry_trip_check on public.enquiries;
create trigger set_enquiry_trip_check before insert on public.enquiries
  for each row execute function public.set_enquiry_trip_check();

-- Fill in enquiries already received.
update public.enquiries set
  passport_status = substring(message from '^\[[^]]*Passport: (Yes|Applying|Not yet)'),
  leave_possible = substring(message from '^\[[^]]*Leave[^]:,]*: (Yes|Not sure)')
where message ~ '^\[(Passport|Leave)';
