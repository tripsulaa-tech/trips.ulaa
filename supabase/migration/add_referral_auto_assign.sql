-- =============================================================================
-- add_referral_auto_assign.sql
-- An enquiry that arrives with a salesperson's referral code is now assigned to
-- that salesperson (handler), not only credited to them (seller). Same for a
-- waitlist signup with a code, when an admin converts it.
--
-- Unchanged: if the same phone/email already has an enquiry for the trip, the
-- code is "Duplicate withheld" and the new one is not assigned through it.
--
-- Run AFTER fix_website_enquiry_not_auto_assigned.sql. Safe to re-run.
-- =============================================================================
begin;

create or replace function ulaa_credit.capture() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
declare who uuid; staff boolean:=exists(select from public.admins where user_id=auth.uid());
 own boolean:=coalesce(new.source,'website') is distinct from 'website';
begin
 if tg_when='BEFORE' then
   new.referral_code:=case when not staff then nullif(upper(trim(new.referral_code)),'') end;
   if new.referral_code is not null and not exists(select from ulaa_credit.team where enabled and referral_code=new.referral_code)
    then raise exception 'Invalid or inactive referral code'; end if;
   return new;
 end if;
 perform pg_advisory_xact_lock(hashtext(new.trip_id::text));
 select user_id into who from ulaa_credit.team where enabled and referral_code=new.referral_code;
 if who is not null and exists(select from ulaa_credit.matching(new)) then who:=null; end if;
 insert into ulaa_credit.credit(id,creator,handler,seller,origin) values(new.id,auth.uid(),
 coalesce(who,case when staff and own then auth.uid() end),who,case when who is not null then 'Referral'
 when new.referral_code is not null then 'Duplicate withheld' when staff and own then 'Staff' else 'Direct' end);
 if new.referral_code is not null then
 insert into ulaa_credit.events(id,action,target,note) values(new.id,'Code submitted',who,new.referral_code);
 end if;
 return new;
end $$;

create or replace function ulaa_credit.convert_waitlist() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
declare who uuid; seat uuid; e public.enquiries;
begin
 if new.referral_code is distinct from old.referral_code then raise exception 'Original code is locked'; end if;
 if old.referral_code is null then return new; end if;
 if public.is_admin() is not true then
   if new.converted_enquiry_id is distinct from old.converted_enquiry_id or
   to_jsonb(new)->'converted_enquiry_ids' is distinct from to_jsonb(old)->'converted_enquiry_ids'
   then raise exception 'Admin conversion required'; end if;
   return new;
 end if;
 select user_id into who from ulaa_credit.team where enabled and referral_code=old.referral_code;
 if who is null then return new; end if;
 perform pg_advisory_xact_lock(hashtext(old.trip_id::text));
 for seat in select value::uuid from jsonb_array_elements_text(coalesce(nullif(to_jsonb(new)->'converted_enquiry_ids','null'), '[]'))
 union select new.converted_enquiry_id loop
   select * into e from public.enquiries where id=seat and trip_id=old.trip_id;
   if found and not exists(select from ulaa_credit.matching(e) m join ulaa_credit.credit d on d.id=m.other
      where d.origin<>'Waitlist' or d.seller is distinct from who) then
    update ulaa_credit.credit set seller=who,handler=who,origin='Waitlist' where id=seat and seller is null and decision is null and paid is null;
    if found then insert into ulaa_credit.events(id,action,target,note) values(seat,'Waitlist',who,old.referral_code); end if;
   end if;
 end loop;
 return new;
end $$;

commit;

-- Optional: assign earlier referral enquiries that nobody has taken yet.
-- update ulaa_credit.credit set handler=seller
--  where handler is null and seller is not null and origin in ('Referral','Waitlist');
