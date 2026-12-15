-- ============================================================================
-- Adds barter support to the Collaboration & Income Tracker
-- (Just Jini -> Collabs). A barter collab is paid in product, a stay, a meal or
-- an experience instead of (or on top of) cash.
--
--   deal_type  'Paid'   -> cash only (every existing row, so nothing changes)
--              'Barter' -> product / service only, no cash
--              'Hybrid' -> cash plus product / service
--
-- Barter value is stored separately from the cash fees on purpose: it is
-- never added to Total Deal Value, Received, Balance Due or the Monthly
-- Income figures, so a barter deal can never show up as "unpaid".
--
-- Run once in Supabase -> SQL Editor (after add_creator_collaboration_tracker.sql).
-- Safe to re-run.
-- ============================================================================

alter table public.creator_collaborations
  add column if not exists deal_type            text    not null default 'Paid',
  add column if not exists barter_item          text,
  add column if not exists barter_value         numeric not null default 0,
  -- 'Not Received' | 'Received'
  add column if not exists barter_status        text    not null default 'Not Received',
  add column if not exists barter_received_date date;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'creator_collaborations_deal_type_check') then
    alter table public.creator_collaborations
      add constraint creator_collaborations_deal_type_check
      check (deal_type in ('Paid', 'Barter', 'Hybrid'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'creator_collaborations_barter_value_check') then
    alter table public.creator_collaborations
      add constraint creator_collaborations_barter_value_check
      check (barter_value >= 0);
  end if;
end $$;
