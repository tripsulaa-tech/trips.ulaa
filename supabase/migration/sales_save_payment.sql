-- Apply AFTER sales_view_payments.sql and add_whole_rupee_payments.sql. Safe to re-run.
-- Lets a salesperson use the full Payment popup on enquiries THEY HANDLE (taken or assigned):
--   * record a payment (delegates to sales_collect_payment, so the collector credit,
--     reference checks and ledger rules stay exactly the same),
--   * set / edit price, discount, price tier and food preference - but only while nothing has
--     been paid yet. After the first payment the price is locked; ask admin.
-- Refunds, add-on charges, invoices, cancellation and no-show remain admin-only.
begin;

create or replace function public.sales_save_payment(
  p_id uuid, p_amount numeric, p_method text, p_utr text, p_request uuid,
  p_total numeric default null, p_discount numeric default null, p_discount_reason text default null,
  p_package_type text default null, p_food text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e public.enquiries;
  price_changed boolean;
  new_total numeric;
begin
  if public.is_sales() is not true or p_request is null then
    raise exception 'Active sales login required' using errcode = '42501';
  end if;
  if not exists (select from ulaa_credit.credit where id = p_id and handler = auth.uid()) then
    raise exception 'Take this enquiry first. Sales can only record payments on their own enquiries.' using errcode = '42501';
  end if;
  select * into strict e from public.enquiries where id = p_id and deleted_at is null for update;
  if e.cancelled_at is not null or e.is_no_show or e.refund_amount > 0
     or e.booking_status in ('cancelled', 'completed') or e.journey_stage = 'not_interested' then
    raise exception 'Booking closed or adjusted. Contact admin' using errcode = '42501';
  end if;

  new_total := coalesce(p_total, e.total_amount);
  price_changed := new_total is distinct from e.total_amount
    or coalesce(p_discount, e.discount_amount, 0) is distinct from coalesce(e.discount_amount, 0)
    or coalesce(p_package_type, e.package_type) is distinct from e.package_type;

  if price_changed then
    if e.amount_paid > 0 or e.booking_id is not null then
      raise exception 'Price is locked once a payment is recorded. Ask admin to change it.' using errcode = '42501';
    end if;
    if new_total is null or new_total < 0 or coalesce(p_discount, 0) < 0 then
      raise exception 'Check the price and discount' using errcode = '22023';
    end if;
  end if;

  if price_changed or p_food is distinct from e.food_preference then
    perform set_config('ulaa.receipt', p_id::text, true);
    update public.enquiries set
      total_amount = new_total,
      discount_amount = coalesce(p_discount, discount_amount),
      discount_reason = case when p_discount is null then discount_reason else nullif(trim(p_discount_reason), '') end,
      package_type = coalesce(p_package_type, package_type),
      food_preference = case when p_food is null then food_preference else p_food end
    where id = p_id;
    perform set_config('ulaa.receipt', '', true);
    if price_changed then
      insert into public.activity_log(enquiry_id, action, details)
      values (p_id, 'Price updated', concat('Total ', new_total, case when coalesce(p_discount, 0) > 0 then concat(' after discount ', p_discount) end, ' · by sales'));
    end if;
  end if;

  if coalesce(p_amount, 0) > 0 then
    perform public.sales_collect_payment(p_id, p_amount, p_method, p_utr, p_request);
  end if;
end $$;
revoke all on function public.sales_save_payment(uuid, numeric, text, text, uuid, numeric, numeric, text, text, text) from public, anon;
grant execute on function public.sales_save_payment(uuid, numeric, text, text, uuid, numeric, numeric, text, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
