-- One shared list of WhatsApp templates. All staff can use, add, edit and delete them.
-- user_id only records who created a template.
create table if not exists public.sales_whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  title text not null check (char_length(title) between 1 and 40),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.sales_whatsapp_templates enable row level security;
revoke all on public.sales_whatsapp_templates from anon;
grant select, insert, update, delete on public.sales_whatsapp_templates to authenticated;
drop policy if exists "Staff manage own templates" on public.sales_whatsapp_templates;
drop policy if exists "Staff share templates" on public.sales_whatsapp_templates;
create policy "Staff share templates" on public.sales_whatsapp_templates for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());
