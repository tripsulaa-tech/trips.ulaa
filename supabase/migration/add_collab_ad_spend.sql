-- ============================================================================
-- Adds "Ad Spend" to the Collaboration & Income Tracker (Just Jini -> Collabs):
-- your own money spent boosting a collab post on Instagram / Meta.
--
-- It is a cost, not part of the deal: it never changes Total Deal Value,
-- Received or Balance Due. The app shows "Net after ads" = deal value - ad spend.
--
-- Run once in Supabase -> SQL Editor (after add_creator_collaboration_tracker.sql),
-- BEFORE deploying the app change. Safe to re-run.
-- ============================================================================

alter table public.creator_collaborations
  add column if not exists ad_spend numeric not null default 0 check (ad_spend >= 0);
