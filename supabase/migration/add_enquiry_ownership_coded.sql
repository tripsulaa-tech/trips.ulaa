-- =============================================================================
-- add_enquiry_ownership_coded.sql
-- enquiry_ownership now also says whether the enquiry arrived with a referral
-- code ("coded"). The Log Call Outcome popup uses it to skip the
-- "Did you bring this traveller?" question when a code was already used.
-- Run AFTER add_sales_take_and_ownership.sql. Safe to re-run.
-- =============================================================================
begin;
create or replace function public.enquiry_ownership(p_ids uuid[]) returns jsonb language sql stable security definer
set search_path=public,pg_temp as $$
 select case when (public.is_admin() or public.is_sales()) then coalesce(jsonb_agg(jsonb_build_object(
  'id',c.id,
  'handler',case when c.handler is not null then coalesce(h.name,'Admin') end,
  'mine',coalesce(c.handler=auth.uid(),false),
  'seller',case when public.is_admin() or c.seller=auth.uid() then t.name when c.seller is not null then 'Another salesperson' end,
  'pending',coalesce(c.decision='Pending',false),
  'claim_mine',coalesce(c.claimant=auth.uid(),false),
  'coded',coalesce(c.origin in ('Referral','Duplicate withheld','Waitlist'),false))),'[]'::jsonb) end
 from ulaa_credit.credit c left join ulaa_credit.team h on h.user_id=c.handler
 left join ulaa_credit.team t on t.user_id=c.seller where c.id=any(p_ids)
$$;
revoke all on function public.enquiry_ownership(uuid[]) from public, anon;
grant execute on function public.enquiry_ownership(uuid[]) to authenticated;
notify pgrst, 'reload schema';
commit;
