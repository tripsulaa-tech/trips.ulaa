-- ============================================================================
-- Live sync for Admin, Sales and the public site  (add_live_signal.sql)
--
-- Run once in Supabase -> SQL Editor. Safe to re-run.
--
-- WHY: Realtime on the data tables themselves cannot reach everyone.
--   * A sales login reads enquiries through the restricted `sales_enquiries`
--     view, and Realtime does not work on views (and sales is blocked from the
--     table itself by "Sales use restricted enquiry view"), so a sales desk
--     never got a push.
--   * Anonymous visitors cannot be sent rows they are not allowed to read
--     (for example an un-published trip), so "hidden again" never reached them.
--
-- WHAT: a tiny table, public.live_signal, with one row per watched table. A
-- trigger on every watched table bumps that row's `version` whenever data
-- changes. The row holds NO business data, only "this table changed", so it is
-- safe to share. Every open page listens to live_signal over Realtime and
-- quietly re-reads its own data through the API it already uses (so every
-- role still only gets what its own permissions allow).
--
--   * Public tables (trips, albums, testimonials, gallery, leaders, site
--     content, and waitlist because seats-left on the public site depend on it):
--     visible to everyone. It is only a counter, never row data.
--   * Everything else (enquiries, payments, waitlist, ...): staff only
--     (admin or sales).
-- ============================================================================

create table if not exists public.live_signal (
  tbl        text primary key,
  version    bigint      not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.live_signal enable row level security;

revoke all on table public.live_signal from public, anon, authenticated;
grant select on table public.live_signal to anon, authenticated;

drop policy if exists "Read public change signals" on public.live_signal;
create policy "Read public change signals" on public.live_signal
  for select to anon, authenticated
  using (
    tbl in ('upcoming_trips', 'completed_trips', 'testimonials', 'gallery',
            'trip_leaders', 'site_content', 'waitlist')
    or public.is_staff()
  );

-- Bumps the version for one table, but only when rows REALLY changed:
--   * a statement that touched zero rows does nothing,
--   * an UPDATE that left every column the same does nothing,
--   * an UPDATE that only changed the ignored column (completed_trips.likes_count,
--     which every public "like" changes) does nothing.
-- Without this, a background job that "updates nothing" could ping every open
-- page forever. SECURITY DEFINER so a public visitor's booking (which fires the
-- trigger) does not need any write access to live_signal.
-- Trigger arguments: 0 = signal name, 1 = primary key column ('' if unknown),
-- 2 = column to ignore on UPDATE ('' for none).
create or replace function public.bump_live_signal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  changed boolean;
begin
  if tg_op = 'INSERT' then
    changed := exists (select 1 from new_rows);
  elsif tg_op = 'DELETE' then
    changed := exists (select 1 from old_rows);
  elsif coalesce(tg_argv[1], '') = '' then
    changed := exists (select 1 from new_rows);
  else
    execute format(
      'select exists (select 1 from new_rows n join old_rows o on o.%1$I = n.%1$I '
      'where (to_jsonb(n) - %2$L) is distinct from (to_jsonb(o) - %2$L))',
      tg_argv[1], coalesce(nullif(tg_argv[2], ''), '__none__'))
    into changed;
  end if;

  if changed then
    insert into public.live_signal (tbl, version, updated_at)
    values (tg_argv[0], 1, now())
    on conflict (tbl) do update
      set version = public.live_signal.version + 1, updated_at = now();
  end if;
  return null;
end;
$$;
revoke all on function public.bump_live_signal() from public, anon, authenticated;

-- Installs the three triggers (insert / update / delete) on a table if it
-- exists, so a project that has not run every older migration does not fail.
create or replace function public.live_signal_watch(
  p_schema text, p_table text, p_signal text, p_ignore text default ''
) returns void language plpgsql as $$
declare
  rel regclass := to_regclass(format('%I.%I', p_schema, p_table));
  pk  text;
begin
  if rel is null then
    raise notice 'live_signal: %.% does not exist, skipped', p_schema, p_table;
    return;
  end if;

  -- single-column primary key, if there is one
  select a.attname into pk
    from pg_index i
    join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
   where i.indrelid = rel and i.indisprimary and i.indnatts = 1;

  execute format('drop trigger if exists zz_live_signal on %s', rel);
  execute format('drop trigger if exists zz_live_signal_ins on %s', rel);
  execute format('drop trigger if exists zz_live_signal_upd on %s', rel);
  execute format('drop trigger if exists zz_live_signal_del on %s', rel);
  execute format(
    'create trigger zz_live_signal_ins after insert on %s referencing new table as new_rows '
    'for each statement execute function public.bump_live_signal(%L, %L, %L)',
    rel, p_signal, coalesce(pk, ''), p_ignore);
  execute format(
    'create trigger zz_live_signal_upd after update on %s referencing old table as old_rows new table as new_rows '
    'for each statement execute function public.bump_live_signal(%L, %L, %L)',
    rel, p_signal, coalesce(pk, ''), p_ignore);
  execute format(
    'create trigger zz_live_signal_del after delete on %s referencing old table as old_rows '
    'for each statement execute function public.bump_live_signal(%L, %L, %L)',
    rel, p_signal, coalesce(pk, ''), p_ignore);

  -- make sure a signal row exists so the first change is an UPDATE, not an INSERT
  insert into public.live_signal (tbl) values (p_signal) on conflict (tbl) do nothing;
end $$;

-- Public content
select public.live_signal_watch('public', 'upcoming_trips',  'upcoming_trips');
select public.live_signal_watch('public', 'completed_trips',  'completed_trips', 'likes_count');
select public.live_signal_watch('public', 'testimonials',    'testimonials');
select public.live_signal_watch('public', 'gallery',         'gallery');
select public.live_signal_watch('public', 'trip_leaders',    'trip_leaders');
select public.live_signal_watch('public', 'site_content',    'site_content');

-- Staff data
select public.live_signal_watch('public', 'enquiries',                 'enquiries');
select public.live_signal_watch('public', 'payments',                  'payments');
select public.live_signal_watch('public', 'waitlist',                  'waitlist');
select public.live_signal_watch('public', 'activity_log',              'activity_log');
select public.live_signal_watch('public', 'trip_finance_snapshots',    'trip_finance_snapshots');
select public.live_signal_watch('public', 'salespeople',               'salespeople');
select public.live_signal_watch('public', 'salesperson_events',        'salesperson_events');
select public.live_signal_watch('public', 'travel_card_settings',      'travel_card_settings');
select public.live_signal_watch('public', 'creator_collaborations',    'creator_collaborations');
select public.live_signal_watch('public', 'creator_collab_brands',     'creator_collab_brands');
select public.live_signal_watch('public', 'creator_rate_calculations', 'creator_rate_calculations');
select public.live_signal_watch('public', 'invoice_generator_invoices','invoice_generator_invoices');

-- Referral payouts / credit ledger -> one shared "referrals" signal
select public.live_signal_watch('ulaa_credit', 'credit',      'referrals');
select public.live_signal_watch('ulaa_credit', 'events',      'referrals');
select public.live_signal_watch('ulaa_credit', 'roster',      'referrals');
select public.live_signal_watch('ulaa_credit', 'collections', 'referrals');
select public.live_signal_watch('ulaa_credit', 'finance',     'referrals');

-- Publish live_signal over Realtime
do $$
begin
  alter publication supabase_realtime add table public.live_signal;
exception
  when duplicate_object then null;
end $$;

notify pgrst, 'reload schema';

drop function if exists public.live_signal_watch(text, text, text, text);

-- Verify: should list one row per watched table.
select tbl, version from public.live_signal order by tbl;
