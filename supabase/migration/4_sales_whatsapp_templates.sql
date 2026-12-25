-- WhatsApp templates saved by each staff member. Each person sees and edits only their own.
create table if not exists public.sales_whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 40),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.sales_whatsapp_templates enable row level security;
revoke all on public.sales_whatsapp_templates from anon;
grant select, insert, update, delete on public.sales_whatsapp_templates to authenticated;
drop policy if exists "Staff manage own templates" on public.sales_whatsapp_templates;
create policy "Staff manage own templates" on public.sales_whatsapp_templates for all to authenticated
  using (public.is_staff() and user_id = auth.uid())
  with check (public.is_staff() and user_id = auth.uid());
