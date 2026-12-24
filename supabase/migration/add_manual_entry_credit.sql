-- =============================================================================
-- add_manual_entry_credit.sql
-- A salesperson who adds an enquiry by hand (any source except website) now gets
-- the referral credit for it, not only the handling.
--
-- Unchanged: website bookings (codes are still ignored while a salesperson is
-- signed in), admin entries, and repeat contacts for a trip (no credit).
--
-- Run AFTER fix_referral_code_dropped_and_suggestions.sql. Safe to re-run.
-- Re-running that file or an older referral migration undoes this: run it again.
-- =============================================================================
begin;

create or replace function ulaa_credit.capture() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
declare who uuid; maker uuid; staff boolean:=exists(select from public.admins where user_id=auth.uid());
 -- The waitlist table has no source column, so read it without naming the field.
 own boolean:=coalesce(to_jsonb(new)->>'source','website') is distinct from 'website';
 seller_login boolean:=exists(select from public.admins where user_id=auth.uid() and role='sales');
begin
 if tg_when='BEFORE' then
   -- A public-form booking keeps its code even if an admin is signed in on that
   -- browser. Salespeople can't apply codes, and neither can manual entries.
   new.referral_code:=case when not seller_login and not (staff and own)
     then nullif(upper(trim(new.referral_code)),'') end;
   if new.referral_code is not null and not exists(select from ulaa_credit.team where enabled and referral_code=new.referral_code)
    then raise exception 'Invalid or inactive referral code'; end if;
   return new;
 end if;
 perform pg_advisory_xact_lock(hashtext(new.trip_id::text));
 select user_id into who from ulaa_credit.team where enabled and referral_code=new.referral_code;
 -- A salesperson's own manual entry.
 if seller_login and own then
   select user_id into maker from ulaa_credit.team where enabled and user_id=auth.uid();
 end if;
 if exists(select from ulaa_credit.matching(new)) then who:=null; maker:=null; end if;
 insert into ulaa_credit.credit(id,creator,handler,seller,origin) values(new.id,auth.uid(),
 coalesce(who,case when staff and own then auth.uid() end),coalesce(who,maker),case when who is not null then 'Referral'
 when new.referral_code is not null then 'Duplicate withheld' when staff and own then 'Staff' else 'Direct' end);
 if new.referral_code is not null then
 insert into ulaa_credit.events(id,action,target,note) values(new.id,'Code submitted',who,new.referral_code);
 end if;
 if maker is not null then
 insert into ulaa_credit.events(id,action,target,note) values(new.id,'Manual entry',maker,'Credited to the salesperson who added it');
 end if;
 return new;
end $$;

-- Manual leads often have no email yet. Let the salesperson add one later;
-- changing an existing name, phone or email on a credited booking still needs an admin.
create or replace function ulaa_credit.lock_credit() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
begin
 if tg_op='DELETE' then
   if exists(select from ulaa_credit.credit where id=old.id and paid is not null) then raise exception 'Settled booking'; end if;
   return old;
 end if;
 if new.referral_code is distinct from old.referral_code then raise exception 'Original code is locked'; end if;
 if public.is_sales() and (new.phone is distinct from old.phone or new.full_name is distinct from old.full_name
   or (new.email is distinct from old.email and coalesce(lower(trim(old.email)),'') not in ('','not-provided@ulaa.local')))
 and exists(select from ulaa_credit.credit where id=old.id and (seller is not null or decision='Pending')) then
 raise exception 'Ask an admin to correct contact details on a referral'; end if;
 if new.trip_id is distinct from old.trip_id or new.group_id is distinct from old.group_id or new.group_seq<>old.group_seq then
   if exists(select from ulaa_credit.credit where id=old.id and (seller is not null or decision='Pending' or paid is not null)) then
    raise exception 'Resolve the referral before moving this booking'; end if;
 end if;
 return new;
end $$;

commit;

-- Optional, run once: also credit manual entries salespeople added earlier.
-- update ulaa_credit.credit c set seller=c.creator
--   from public.enquiries e, ulaa_credit.team t
--  where e.id=c.id and t.user_id=c.creator and t.enabled and e.source<>'website'
--    and e.deleted_at is null and c.origin='Staff' and c.seller is null
--    and c.decision is null and c.paid is null
--    and not exists(select from ulaa_credit.matching(e));
