-- =============================================================================
-- fix_referral_code_dropped_and_suggestions.sql
-- 1. A referral code typed on the website was silently thrown away when an admin
--    was signed in on the same browser, so nothing was credited or assigned.
-- 2. Waitlist signups no longer read enquiries-only column "source".
-- 3. search_referrers(): name suggestions for the booking form.
--
-- Run AFTER add_referral_auto_assign.sql. Safe to re-run.
-- =============================================================================
begin;

create or replace function ulaa_credit.capture() returns trigger language plpgsql security definer
set search_path=public,pg_temp as $$
declare who uuid; staff boolean:=exists(select from public.admins where user_id=auth.uid());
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
 if who is not null and exists(select from ulaa_credit.matching(new)) then who:=null; end if;
 insert into ulaa_credit.credit(id,creator,handler,seller,origin) values(new.id,auth.uid(),
 coalesce(who,case when staff and own then auth.uid() end),who,case when who is not null then 'Referral'
 when new.referral_code is not null then 'Duplicate withheld' when staff and own then 'Staff' else 'Direct' end);
 if new.referral_code is not null then
 insert into ulaa_credit.events(id,action,target,note) values(new.id,'Code submitted',who,new.referral_code);
 end if;
 return new;
end $$;

-- Public on purpose (the booking form is anonymous). Returns at most 5 active
-- salespeople, and only once enough has been typed.
create or replace function public.search_referrers(p_query text)
returns table(name text, code text) language sql stable security definer
set search_path = public, pg_temp as $$
  select t.name, t.referral_code
    from ulaa_credit.team t
   where t.enabled and length(trim(p_query)) >= 2
     -- Any word of the name ("Kabs" finds "Mohamed Kabs"), or the code itself.
     and (starts_with(lower(t.name), lower(trim(p_query)))
          or position(' ' || lower(trim(p_query)) in lower(t.name)) > 0
          or t.referral_code = upper(trim(p_query))
          or (length(trim(p_query)) > 5 and starts_with(t.referral_code, upper(trim(p_query)))))
   order by t.name
   limit 5
$$;
revoke all on function public.search_referrers(text) from public;
grant execute on function public.search_referrers(text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
