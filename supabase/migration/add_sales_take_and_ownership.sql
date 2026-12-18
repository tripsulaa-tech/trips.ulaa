begin;
create or replace function public.sales_take(p_id uuid) returns void language plpgsql security definer
set search_path=public,pg_temp as $$
declare c ulaa_credit.credit; n text;
begin
 if not public.is_sales() then return; end if;
 select * into c from ulaa_credit.credit where id=p_id for update;
 if not found then raise exception 'Enquiry not found'; end if;
 if c.handler is null then
  update ulaa_credit.credit set handler=auth.uid() where id=p_id;
  insert into ulaa_credit.events(id,action,target,note) values(p_id,'Take handler',auth.uid(),'Took enquiry');
 elsif c.handler<>auth.uid() then
  select name into n from ulaa_credit.team where user_id=c.handler;
  raise exception 'Already handled by %', coalesce(n,'Admin');
 end if;
end $$;

create or replace function public.enquiry_ownership(p_ids uuid[]) returns jsonb language sql stable security definer
set search_path=public,pg_temp as $$
 select case when (public.is_admin() or public.is_sales()) then coalesce(jsonb_agg(jsonb_build_object(
  'id',c.id,
  'handler',case when c.handler is not null then coalesce(h.name,'Admin') end,
  'mine',coalesce(c.handler=auth.uid(),false),
  'seller',case when public.is_admin() or c.seller=auth.uid() then t.name when c.seller is not null then 'Another salesperson' end,
  'pending',coalesce(c.decision='Pending',false),
  'claim_mine',coalesce(c.claimant=auth.uid(),false))),'[]'::jsonb) end
 from ulaa_credit.credit c left join ulaa_credit.team h on h.user_id=c.handler
 left join ulaa_credit.team t on t.user_id=c.seller where c.id=any(p_ids)
$$;
revoke all on function public.sales_take(uuid), public.enquiry_ownership(uuid[]) from public, anon;
grant execute on function public.sales_take(uuid), public.enquiry_ownership(uuid[]) to authenticated;
notify pgrst, 'reload schema';
commit;
