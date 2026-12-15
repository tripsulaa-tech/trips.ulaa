-- ============================================================================
-- Adds the Influencer Collaboration & Income Tracker tables, used by the
-- "Collaboration & Income Tracker" card on the Creator Rate Calculator page
-- (Just Jini -> Rates). Replaces the Google Sheets workbook:
--
--   * creator_collaborations  -> Tab 1 "Master Collaboration Tracker" and the
--                                source for Tab 2 "Monthly Income Dashboard"
--                                and Tab 3 "Ad Rights Tracker"
--   * creator_collab_brands   -> Tab 4 "Brand Database" (contacts)
--
-- Only raw, entered values are stored. Month, Total Deal Value, Total
-- Received, Balance Due, Payment Status, Ad Rights expiry date and expiry
-- reminder are derived in the app (src/admin/creatorRate/collabTrackerCalc.ts)
-- so they can never drift out of sync with the figures they come from.
-- Currency is INR. Financial year runs April to March.
--
-- RLS: authenticated admins only, no public policy (internal finance data).
--
-- Run once in Supabase -> SQL Editor (or `supabase db execute`). Safe to re-run.
-- ============================================================================

create table if not exists public.creator_collaborations (
  id                       uuid not null default uuid_generate_v4(),

  brand_name               text not null,
  campaign_name            text,
  contact_person           text,
  deliverables             text,
  go_live_date             date,
  content_link             text,

  collaboration_fee        numeric not null default 0 check (collaboration_fee >= 0),

  -- 'Yes' | 'No' | 'To Be Confirmed'
  ad_rights                text not null default 'No',
  ad_rights_type           text,
  ad_rights_duration       text,
  ad_rights_fee            numeric not null default 0 check (ad_rights_fee >= 0),
  usage_start_date         date,
  -- 'Not Started' | 'Active' | 'Expired' | 'Renewal Requested'
  usage_status             text not null default 'Not Started',
  renewal_fee              numeric not null default 0 check (renewal_fee >= 0),

  -- Kept separate so instalments can be recorded without double counting.
  advance_received         numeric not null default 0 check (advance_received >= 0),
  other_payments_received  numeric not null default 0 check (other_payments_received >= 0),
  payment_due_date         date,
  payment_date             date,

  exclusivity_period       text,
  remarks                  text,

  created_at               timestamptz default now(),
  updated_at               timestamptz default now(),

  constraint creator_collaborations_pkey primary key (id)
);

create index if not exists creator_collaborations_go_live_idx
  on public.creator_collaborations (go_live_date desc);
create index if not exists creator_collaborations_brand_idx
  on public.creator_collaborations (lower(brand_name));

create table if not exists public.creator_collab_brands (
  id               uuid not null default uuid_generate_v4(),
  brand_name       text not null,
  contact_person   text,
  email            text,
  phone            text,
  instagram_handle text,
  notes            text,
  created_at       timestamptz default now(),
  updated_at       timestamptz default now(),

  constraint creator_collab_brands_pkey primary key (id)
);

create unique index if not exists creator_collab_brands_name_idx
  on public.creator_collab_brands (lower(brand_name));

alter table public.creator_collaborations enable row level security;
alter table public.creator_collab_brands enable row level security;

drop policy if exists "Admin all creator collaborations" on public.creator_collaborations;
create policy "Admin all creator collaborations" on public.creator_collaborations
  for all using (auth.role() = 'authenticated');

drop policy if exists "Admin all creator collab brands" on public.creator_collab_brands;
create policy "Admin all creator collab brands" on public.creator_collab_brands
  for all using (auth.role() = 'authenticated');
