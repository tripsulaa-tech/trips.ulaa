-- Admin chooses each salesperson's referral code (instead of the random ULAA-XXXXXXXXXX default).
-- Codes are 3-24 characters: A-Z, 0-9 and "-", stored upper-case, and must be unique.
-- Changing a code only affects future use: enquiries already credited keep their credit
-- (it is linked to the salesperson, not the code text), but the old code stops validating.
create or replace function public.admin_set_referral_code(p_id uuid, p_code text)
returns void
language plpgsql security definer set search_path = public
as $$
declare c text := upper(trim(coalesce(p_code, '')));
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  if c !~ '^[A-Z0-9][A-Z0-9-]{2,23}$' then
    raise exception 'Use 3 to 24 letters, numbers or hyphens (for example ULAA-KAB).';
  end if;
  begin
    update public.salespeople set referral_code = c where id = p_id;
  exception when unique_violation then
    raise exception 'That code is already used by someone else.';
  end;
  if not found then raise exception 'Salesperson not found.'; end if;
end $$;
revoke all on function public.admin_set_referral_code(uuid, text) from public, anon;
grant execute on function public.admin_set_referral_code(uuid, text) to authenticated;
