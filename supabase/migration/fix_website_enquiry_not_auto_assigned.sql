-- Website enquiries are no longer auto-assigned to the admin who happened to be
-- signed in when submitting the public form. Only enquiries an admin logs
-- manually (source other than 'website') are auto-taken by that admin.
-- Existing wrongly-assigned rows can be cleared with the UPDATE at the bottom.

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
 case when staff and own then auth.uid() end,who,case when who is not null then 'Referral'
 when new.referral_code is not null then 'Duplicate withheld' when staff and own then 'Staff' else 'Direct' end);
 if new.referral_code is not null then
 insert into ulaa_credit.events(id,action,target,note) values(new.id,'Code submitted',who,new.referral_code);
 end if;
 return new;
end $$;

-- Optional clean-up: un-assign website enquiries that were auto-taken by staff.
-- update ulaa_credit.credit c set handler=null, origin='Direct'
--  from public.enquiries e
--  where e.id=c.id and e.source='website' and c.origin='Staff' and c.handler=c.creator;
