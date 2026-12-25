// =============================================
// Ulaa - TypeScript Types & Interfaces
// =============================================

// =============================================
// Trip Detail Page — extended content blocks (Admin-managed, optional)
// =============================================

export interface TripHighlightCard {
  icon: string;        // emoji or short icon label
  heading: string;
  description: string;
}

export interface TripInclusionItem {
  icon: string;        // emoji or icon label shown next to the item
  description: string;
}

export interface TripIncludedGroup {
  icon: string;        // emoji or icon-library key shown next to the heading
  heading: string;     // e.g. "Premium Stay Experience"
  bullets: string[];   // sub-items shown as a bulleted list below the heading
}

export interface TripGalleryItem {
  photo: string;       // uploaded image URL
  description: string; // caption / place name
}

export interface TripConfidenceItem {
  icon: string;
  description: string;
}

// Fixed marketing tag shown in the 4-icon row on the public Trip Card
// (e.g. "Girls-Only" / "Safe & fun", "Luxury Stays" / "Handpicked").
// Admin-managed per trip via Add/Edit Trip → Overview & Itinerary tab; see
// add_trip_card_feature_tags.sql. When a trip has none set, TripCard falls
// back to auto-generated tags built from real trip data (traveler count,
// duration, destination count) instead.
export interface TripCardFeatureTag {
  icon: string;      // icon-library key, see constants/tripHighlightIcons.ts
  label: string;      // bold label shown in the icon row, e.g. "Girls-Only"
  sublabel?: string;   // unused by the current card display; kept optional for older saved data
}

export interface TripEndBanner {
  image: string;
  heading: string;
  description: string;
  cta_label: string;
  cta_url: string;
}

// Internal (admin-only) cost/profit record for a trip — never shown on the
// public site. Kept as a single JSONB blob (see add_trip_finance.sql)
// rather than a pile of individual columns, matching
// end_banner/cancellation_policy above. All amounts are in ₹.
//
// Shape mirrors how the business actually thinks about a trip's money:
//   - Ulaa's own costs: promotion, and the two per-traveler costs (entry
//     tickets + welcome kits) that scale with headcount.
//   - The on-ground agency Ulaa pays, either as one fixed lump sum or as a
//     per-traveler rate (agency_amount_type controls which).
//   - The trip organiser's own expenses, which are their spend to run the
//     trip on the ground and are NOT necessarily proportional to traveler
//     count (e.g. the organiser might pay the agency a flat amount
//     regardless of how many people showed up) — so these are always
//     entered as-is, never auto-multiplied.
//   - Child Fare add-ons (see PaymentFormFields's Child Fare chip) get
//     their own vendor/entry-ticket/kit rates, since a child costs
//     Ulaa a different (and usually lower) amount on every one of those
//     lines than an adult traveler does. Charged as one flat rate per
//     trip — never per-child — and locked from the payment form once set
//     here, so an add-on can never drift from the trip's configured rate.
// See src/utils/tripFinance.ts for how these roll up into a profit summary.
//
// Extra cost lines (cost_items) cover everything else on the agency's quote
// — transport, stay, food, parking, toll, and optional activities — as one
// simple, generic list instead of a new field per cost. Each line has ONE
// rate and ONE way of being multiplied (see TripCostItem below).
export interface TripFinance {
  // LEGACY — these three used to be dedicated inputs. They are now just
  // cost lines in `cost_items` (Ad / Promotion Spend = lump sum, Entry Ticket
  // and Traveler Kit = per traveler). Old records may still carry a value
  // here; foldLegacyCosts() (utils/tripFinance.ts) converts it into a cost
  // line on read, so nothing new writes to these.
  ad_spend?: number | null;
  entry_ticket_cost_per_person?: number | null;
  kit_cost_per_person?: number | null;
  agency_name: string;                         // on-ground agency Ulaa pays
  agency_amount_type: 'fixed' | 'per_traveler';
  agency_amount: number | null;                // interpreted per agency_amount_type
  // Single flat rate per trip (same for every Child Fare add-on on this
  // trip — no per-child override, see PaymentFormFields's Child Fare
  // chip). Kept as its own set of fields rather than folded into the
  // adult entry_ticket/kit fields above, since kids can differ from
  // adults on every one of these numbers.
  child_fare_amount: number | null;              // what the traveler is charged for a Child Fare add-on
  child_fare_vendor_amount: number | null;       // what Ulaa pays the on-ground agency per child
  child_fare_entry_ticket_cost: number | null;   // per-child entry ticket cost (can differ from the adult rate above)
  child_fare_kit_cost: number | null;            // per-child welcome-kit cost (can differ from the adult rate above; not always 0)
  organiser_name: string;                      // person running the trip on-ground
  // LEGACY — the organiser's four dedicated inputs are now ordinary lines in
  // `organiser_expenses` (Travel Tickets, Agency Payment, Miscellaneous, Own
  // Entry Ticket). Old records may still carry a value here;
  // foldLegacyCosts() (utils/tripFinance.ts) converts it into an expense
  // line on read, so nothing new writes to these.
  organiser_travel_cost?: number | null;
  organiser_agency_payment?: number | null;
  organiser_misc_expense?: number | null;
  organiser_own_entry_ticket?: number | null;
  organiser_expenses?: TripOrganiserExpense[];  // what the on-ground organiser spends, one line per expense. Missing = none.
  cost_items?: TripCostItem[];                  // generic extra cost lines (transport, stay, food, optional activities...). Missing = none.
  notes: string;                                // free-text notes (payment terms, receipts, etc.)
}

// One expense line for the Trip Organiser. Same idea as a TripCostItem but
// simpler: an organiser spends actual amounts, so there is no rate x people
// maths — each line is just a name and the amount spent.
export interface TripOrganiserExpense {
  id: string;                  // stable key for the editor row
  name: string;                // e.g. "Travel Tickets", "Miscellaneous"
  amount: number | null;       // ₹ actually spent
}

// One generic cost line on a trip. `basis` decides how `rate` is multiplied:
//   fixed         — one lump sum, quantity is always 1        (Transport, Stay, Parking, Toll)
//   per_traveler  — rate x every booked traveler              (Food)
//   per_selected  — rate x `quantity`, a headcount entered by  (Water Activities, Jatayu)
//                   hand for activities only some travelers pick
// `quantity` is only read when basis === 'per_selected'.
export type TripCostBasis = 'fixed' | 'per_traveler' | 'per_selected';

export interface TripCostItem {
  id: string;                  // stable key for the editor row
  name: string;                // e.g. "Transport", "Water Activities", "Jatayu"
  basis: TripCostBasis;
  rate: number | null;         // ₹ — lump sum for fixed, ₹ per person otherwise
  quantity: number | null;     // how many people opted in (per_selected only, when option_id is not set)
  // Links this cost line to a public TripOption. When set on a
  // 'per_selected' line, the headcount is COUNTED from real bookings that
  // picked that option (Enquiry.selected_option_ids) instead of typed in.
  option_id?: string | null;
}

// =============================================
// Trip options & packages (public + admin)
// =============================================
// One generic model instead of hardcoded tiers:
//   - An OPTION is one thing a traveler can take on top of the base trip
//     (Water Activities, Jatayu, ...) with the extra price they pay.
//   - A PACKAGE is just a named preset that ticks a set of options
//     ("Basic" = none, "Premium" = Water Activities).
// A package's price is DERIVED: trip's active price + sum of its options'
// prices — never typed in separately, so it can't drift. What ULAA pays for
// an option lives in trip_finance.cost_items (admin-only), linked by
// option_id. Stored as one JSONB blob on upcoming_trips.trip_options.
export interface TripOption {
  id: string;                  // stable key, referenced by packages, bookings and cost lines
  name: string;                // e.g. "Water Activities"
  description: string;         // short public blurb, optional
  price: number | null;        // ₹ extra per person charged to the traveler
}

export interface TripPackage {
  id: string;
  name: string;                // e.g. "Basic", "Premium"
  description: string;         // short public blurb, optional
  option_ids: string[];        // options this package includes (empty = base trip only)
  highlight?: boolean;         // shows a "Most popular" badge
  // Early-bird price applies to this package. Off (or missing) = the package
  // is always charged the regular trip price, even inside the early-bird
  // window (e.g. Basic has no early bird, only Premium does).
  early_bird?: boolean;
  // Admin-set price per person for this package (e.g. Basic ₹10,000,
  // Premium ₹12,000). Blank/null = derived: trip price + its options.
  price?: number | null;
  // Early-bird price per person for this package, used while the trip's
  // early-bird window is open. Only used when `early_bird` is on and
  // `price` is set; blank = no early-bird discount on this package.
  early_bird_price?: number | null;
  // Seat-limited early bird only: this package exists ONLY for the early-bird
  // seats (e.g. "Early Bird", first 5 people). While seats last it is priced
  // early-bird and can carry "Most popular"; once every seat is taken it stays
  // visible but greyed out as "Sold out" and can't be booked. When any package
  // has this on, the seat discount reaches ONLY such packages (so a separate
  // "Normal" package keeps its regular price). No package with it = old
  // behaviour: the seat discount comes off every package.
  early_bird_only?: boolean;
}

export interface TripOptionsConfig {
  options: TripOption[];
  packages: TripPackage[];
}

// Saved position/zoom for a trip's cover_image, set via the Cover Image
// Editor (Admin → Add/Edit Trip → Media → CoverImageCropEditor). A single
// focal point + zoom is stored — not a separate crop per layout — and gets
// applied on top of each layout's own object-fit: cover container, so the
// same composition holds across the Trip Card, Desktop Hero, and Mobile
// Hero. See getCoverImageStyle in utils/utils-index.ts.
export interface CoverImageCrop {
  x: number;    // 0-100, focal point as % of image width (object-position x)
  y: number;    // 0-100, focal point as % of image height (object-position y)
  zoom: number; // >=1, extra scale on top of object-fit: cover (1 = no zoom)
  // Trip Card only. 'contain' shows the whole image uncropped (over a blurred
  // copy of itself) instead of trimming it to the card's shape — for posters /
  // photos with baked-in text. Optional and stored inside the existing jsonb
  // column, so no migration; missing = 'cover' (previous behaviour).
  fit?: 'cover' | 'contain';
}

/** One tab of the mobile bottom nav as edited in the admin "Bottom Nav Bar" section. */

export interface UpcomingTrip {
  id: string;
  title: string;
  destination: string;
  slug: string;
  start_date: string;
  end_date: string;
  duration: string;
  description: string;
  itinerary: ItineraryDay[];
  not_included: string[];
  meeting_point?: string;
  meeting_point_map_url?: string;
  // Optional structured assembly-point logistics, shown on the public trip
  // page and the itinerary PDF's Meeting Point section. All optional and
  // independent of meeting_point (which stays the free-text location line)
  // — see add_trip_meeting_point_details.sql.
  meeting_time?: string;
  meeting_terminal?: string;
  meeting_details?: string;
  faqs: FAQ[];
  total_seats: number;
  seats_booked: number;
  // Manual display order for trip cards on the public site (homepage
  // preview + full /trips listing) — lower sorts first. Set/changed via the
  // ↑/↓ controls in Admin → Upcoming Trips (AdminTripsTable.tsx), not the
  // Add/Edit Trip form. New trips are appended to the end automatically
  // (see createUpcomingTrip in services/api/trips.ts). null only
  // transiently before a trip's first save. See add_trip_sort_order.sql.
  sort_order?: number | null;
  // Not a DB column — merged in client-side (see getUpcomingTrips /
  // getUpcomingTripBySlug) from get_waitlist_reserved_counts(). Counts
  // people still active on the waitlist (waiting/notified) so the public
  // site doesn't let a new visitor book a seat that's next in line for
  // someone who's already been waiting.
  waitlist_reserved?: number;
  price?: number;
  early_bird_price?: number | null;
  early_bird_deadline?: string | null;
  // Seat-limited early bird ("first N paid people get early_bird_price").
  // When set together with early_bird_price the deadline above is ignored
  // and only seats decide. Null/unset = deadline-based early bird as before.
  // See add_early_bird_seat_limit.sql.
  early_bird_seats?: number | null;
  // Not a DB column — merged in client-side (see getUpcomingTrips) from
  // get_early_bird_seats_taken(): early-bird seats already paid for.
  early_bird_seats_taken?: number;
  // Optional "was ₹X" marketing price, shown crossed out next to whichever
  // of price/early_bird_price is currently active. Independent of the
  // early-bird mechanism itself — see getStrikeThroughPrice in utils/index.ts
  // for how it combines with (and falls back around) early-bird pricing.
  strike_through_price?: number | null;
  // Optional advance/reservation amount (in ₹) shown on the public trip page
  // in place of the "Seats available" badge, e.g. "Reserve today with only
  // ₹8,999 — Remaining ₹8,000 payable before the trip." Left null/unset
  // falls back to the old seats-availability badge. See
  // add_trip_advance_amount.sql.
  advance_amount?: number | null;
  // Optional named flash offer (e.g. "Diwali Dhamaka"), distinct from
  // early_bird above — early_bird is a long-running book-before-deadline
  // discount, special_offer is a short, named occasion sale. Live from
  // special_offer_date through special_offer_end_date inclusive (both
  // dates local, e.g. set a 3-day window for a long-weekend sale); leaving
  // special_offer_end_date unset runs the offer for special_offer_date
  // only. See getActivePrice in utils/utils-index.ts for how it takes
  // precedence over early_bird/regular price while active. See
  // add_trip_special_offer.sql and add_trip_special_offer_end_date.sql.
  special_offer_name?: string | null;
  special_offer_price?: number | null;
  special_offer_date?: string | null;
  special_offer_end_date?: string | null;
  // When true, silences the special-offer *promotion* for this trip — the
  // homepage SpecialOfferPopup and the TripCard's gradient border/badge —
  // without touching special_offer_price/date above, so the offer (if
  // still within its date window) keeps applying quietly. See
  // add_trip_hide_special_offer_promo.sql.
  hide_special_offer_promo?: boolean;
  // Optional fixed marketing tags (up to 4) shown in the icon row on the
  // public Trip Card, e.g. "Girls-Only" / "Safe & fun". Left unset, the
  // card falls back to auto-generated tags from real trip data (travelers,
  // duration, destination count). See TripCardFeatureTag above
  // and add_trip_card_feature_tags.sql.
  card_feature_tags?: TripCardFeatureTag[] | null;
  /** Admin-set "Filling fast" badge; off by default. */
  filling_fast?: boolean;
  // Domestic vs. international, used by the DB's set_enquiry_trip_type()
  // trigger to auto-fill enquiries.trip_type on new bookings, which in turn
  // drives calculate_suggested_refund()'s domestic/international-specific
  // cancellation windows. Left null means "not set" — the trigger then
  // leaves enquiries.trip_type null too, so set it for accurate refund
  // suggestions.
  trip_type?: 'domestic' | 'international' | null;
  /** Vehicle shown on the countdown card's route. Domestic trips only: 'train' or 'bus'
   *  (Bus / Van). Null = default (Bus for domestic, plane otherwise). See add_trip_travel_mode.sql. */
  travel_mode?: 'train' | 'bus' | null;
  cover_image?: string;
  // Optional saved position/zoom for cover_image, set via the Cover Image
  // Editor in Admin → Add/Edit Trip → Media. Stores a single focal point +
  // zoom level (not per-layout crops) that TripCard and the desktop hero
  // in TripDetailPage apply on top of their own object-fit: cover
  // container — see getCoverImageStyle in utils/utils-index.ts. Optional so
  // existing trips with no saved crop keep using plain object-cover
  // (unchanged default behaviour), no migration required. The mobile hero
  // does NOT use this crop — see hero_mobile_image below.
  cover_image_crop?: CoverImageCrop | null;
  // Optional separate image for the mobile hero banner on the trip detail
  // page (Admin → Add/Edit Trip → Media). Same pattern as About page's
  // hero.mobile_image — an independently uploaded tall/portrait photo
  // rather than a crop of cover_image. Falls back to the cropped
  // cover_image on mobile when left empty, so existing trips with no
  // separate mobile image keep working unchanged.
  hero_mobile_image?: string;
  // Internal-only cost/profit record — see TripFinance above. Never read by
  // any public-facing page/component; admin-only (Add/Edit Trip → Finances
  // & Profit tab, and the read-only summary on the Trip Details view).
  trip_finance?: TripFinance | null;
  // Public packages/options a traveler can choose from — see
  // TripOptionsConfig. Null/empty = a plain single-price trip.
  trip_options?: TripOptionsConfig | null;
  gallery_images: string[];
  terms_and_conditions?: string;
  cancellation_policy?: CancellationPolicy;
  // ── Extended content blocks (Admin → Upcoming Trips → Add/Edit Trip) ──
  // Each field is optional so existing trips keep working with no migration.
  highlight_cards?: TripHighlightCard[];        // Rich highlight cards (icon+heading+desc)
  accommodation_description?: string;           // "Stay. Relax. Repeat." section body
  accommodation_photos?: string[];              // Accommodation photo gallery
  included_items?: TripInclusionItem[];         // Included items with icons
  included_groups?: TripIncludedGroup[];        // Grouped "What's Included" — heading + bulleted sub-items; preferred over included_items when present
  not_included_items?: TripInclusionItem[];     // Not-included items with icons
  gallery_items?: TripGalleryItem[];            // "Places You'll Post" — photo + caption
  gallery_description?: string;                 // "Places You'll Definitely Post" section intro paragraph
  fashion_photos?: string[];                    // Fashion aesthetics inspiration photos
  fashion_description?: string;                 // "Fashion Aesthetics" section intro paragraph
  things_to_carry_items?: TripInclusionItem[];  // Things to Carry with icon (rich variant of things_to_carry)
  // Reference into the `trip_leaders` directory (see
  // src/admin/AdminTripLeaders.tsx) — which directory entry is this trip's
  // assigned Trip Leader. null/undefined means no leader is assigned (the
  // "Meet Your Trip Leader" section is hidden on the public page and PDF).
  // The public site and PDF read live from the linked `trip_leaders` row
  // (see trip_leader below) rather than a per-trip copy, so editing a
  // leader's directory entry (Admin → Trip Leaders) updates every trip
  // that references them.
  trip_leader_id?: string | null;
  // The joined `trip_leaders` row for trip_leader_id — populated by
  // getUpcomingTrips/getUpcomingTripBySlug/getAllUpcomingTripsAdmin
  // (services/api/trips.ts) via a foreign-key select, not a real column on
  // upcoming_trips. Never write this back to the DB.
  trip_leader?: TripLeader | null;
  confidence_items?: TripConfidenceItem[];      // "Travel with Confidence" items
  confidence_description?: string;              // "Travel with Confidence" section body
  meeting_address?: string;                     // Street/full address for meeting point
  end_banner?: TripEndBanner;                   // End-of-page full-width banner
  // Single lifecycle status, replacing the old independent is_published /
  // is_coming_soon booleans — see add_trip_status_lifecycle.sql.
  //   draft       - hidden everywhere on the public site
  //   coming_soon - public, but TripCard renders a stripped-down teaser (no
  //                 price/date/seats/booking CTA) and TripDetailPage shows
  //                 only the hero banner + a short "Coming Soon" message,
  //                 hiding itinerary/pricing/booking content
  //   published   - public, full bookable trip page
  status: 'draft' | 'coming_soon' | 'published';
  // When true, hides the "Download itinerary PDF" option from the public
  // Trip Detail page for this trip (all three entry points — hero button,
  // header icon, and booking-panel link). Admin's own itinerary PDF
  // download (Admin → Upcoming Trips) is unaffected. Defaults to false
  // (shown) so existing trips keep working with no migration. See
  // add_trip_hide_pdf_download.sql.
  hide_pdf_download?: boolean;
  // When true, the Trip Detail hero doesn't draw the trip title over the
  // banner (it stays in the page as screen-reader/SEO text) — for banner
  // artwork that already has the title written into it. See
  // add_trip_banner_has_text.sql.
  banner_has_text?: boolean;
  created_at: string;
  updated_at: string;
}

// Admin-only frozen copy of a trip's money data, kept in the separate
// trip_finance_snapshots table (NOT on completed_trips — that table is
// publicly readable for published albums). Lets the Trip Finance tab keep
// showing a trip's Finances & Profit and Pricing after its upcoming_trips row
// has been deleted. See add_trip_finance_snapshots.sql.
export interface TripPricingSnapshot {
  price?: number | null;
  early_bird_price?: number | null;
  early_bird_deadline?: string | null;
  strike_through_price?: number | null;
  advance_amount?: number | null;
  special_offer_name?: string | null;
  special_offer_price?: number | null;
  special_offer_date?: string | null;
  special_offer_end_date?: string | null;
  trip_options?: TripOptionsConfig | null;
}

// Same shape useTripFinanceData's TripRevenue produces from live enquiries.
export interface TripRevenueSnapshot {
  bookedCount: number;
  totalRevenue: number;
  childFareCount: number;
  optionCounts: Record<string, number>;
  // Paid minus refunded on cancelled / no-show bookings (see
  // retainedFromCancellations in utils/tripFinance.ts). Optional: snapshots
  // saved before this existed don't carry it and read as 0.
  retainedRevenue?: number;
}

export interface TripFinanceSnapshot {
  trip_id: string;
  title: string;
  destination?: string | null;
  trip_date?: string | null;
  total_seats?: number | null;
  seats_booked?: number | null;
  trip_finance: TripFinance | null;
  trip_pricing: TripPricingSnapshot | null;
  trip_revenue: TripRevenueSnapshot | null;
  captured_at: string;
}

export interface CompletedTrip {
  id: string;
  title: string;
  destination: string;
  map_url?: string;
  slug: string;
  trip_date: string;
  description: string;
  story?: string;
  batch?: string;
  participants: number;
  cover_image?: string;
  gallery_images: string[];
  is_published: boolean;
  created_at: string;
  updated_at: string;
  // Public-facing like count on the album page (AlbumPage.tsx). Stored
  // server-side (not per-browser) so it persists across devices and shows
  // a real total — see incrementCompletedTripLikes/decrementCompletedTripLikes
  // in api.ts and add_completed_trip_likes.sql.
  likes_count: number;
  // Snapshot of the upcoming trip's planning content, copied over
  // automatically when the album is created. Admin reference only — never
  // rendered on the public album page (AlbumPage.tsx).
  original_itinerary?: ItineraryDay[];
  // Rich (icon-based) snapshot, fed from upcoming_trips' highlight_cards /
  // included_items. Preferred over the legacy plain-text fields below when
  // present — see AdminAlbums.tsx and fix_completed_trip_snapshot_source.sql.
  original_highlight_cards?: TripHighlightCard[];
  original_included_items?: TripInclusionItem[];
  // Legacy plain-text snapshot. Only trips completed before
  // fix_completed_trip_snapshot_source.sql have real data here — kept as a
  // fallback so their history isn't lost, not written to for new albums.
  original_highlights?: string[];
  original_included?: string[];
  original_not_included?: string[];
}

export interface GalleryImage {
  id: string;
  image_url: string;
  alt_text?: string;
  destination?: string;
  sort_order: number;
  is_featured: boolean;
  created_at: string;
}

// 'cancelled' is kept in the union only for backward compatibility with
// rows written before add_booking_state.sql — computeJourneyStage() no
// longer produces it going forward. Whether a booking is cancelled now
// lives entirely in Enquiry.booking_state, kept independent so journey_stage
// always reports the highest legitimate stage actually reached, even after
// cancellation (see add_booking_state.sql for the full rationale).
export type JourneyStage = 'new_enquiry' | 'contacted' | 'advance_pending' | 'advance_paid'
  | 'confirmed' | 'balance_pending' | 'fully_paid' | 'checked_in' | 'completed' | 'cancelled' | 'not_interested';

// Why a lead was closed out before ever becoming a booking — only ever set
// alongside status: 'closed' (see updateEnquiryStatus in services/api.ts,
// which clears this back to null on every non-closed status change,
// including reopening). Deliberately doesn't include a bare "not_interested"
// value — the closing action itself is already called "Not Interested"
// throughout the UI (journey_stage, badge, button label), so a same-named
// reason would just restate that without adding anything; "Other" covers
// the generic/unspecified case instead. Optional/nullable since older
// closed rows predate this column — see add_closed_reason.sql.
export type ClosedReason =
  | 'no_response' | 'price_too_high' | 'date_conflict' | 'destination_changed'
  | 'booked_elsewhere' | 'personal_reason' | 'wrong_number' | 'other';

// Outcome picked in the "Record Contact Outcome" popup shown when an admin
// moves a lead from New to Contacted — see recordContactOutcome() in
// services/api.ts and ContactOutcomeModal.tsx. Distinct from ClosedReason:
// several outcomes (interested/needs_time/call_later/no_response) don't
// close the lead at all. See add_contact_outcome.sql.
export type ContactOutcome =
  | 'interested' | 'needs_time' | 'call_later' | 'payment_arrangement'
  | 'no_response' | 'not_interested' | 'wrong_number';

// Why a booking was cancelled — captured in the Cancel Booking popup (CRM
// spec section 10). Distinct from ClosedReason: this only ever applies to a
// booking that had already started the Booking Journey (money on it, a
// booking_id assigned), whereas ClosedReason is for a lead that never got
// that far. No 'no_show' entry here — attendance is its own independent
// axis (Enquiry.is_no_show, CRM spec section 4), captured via the separate
// no-show checkbox in the same popup rather than folded into the reason
// list. See add_cancellation_reason.sql.
export type CancellationReason =
  | 'medical' | 'personal' | 'emergency' | 'visa' | 'price' | 'other';

// What a Booking Follow-up reminder is actually about — see
// add_booking_follow_up.sql (CRM spec section 8B). Distinct from
// ContactOutcome/ClosedReason: this only ever applies once a booking has
// started (past Advance Pending), whereas those apply before one exists.
// Also distinct from the plain lead follow_up_at date, which carries no
// type at all — a bare date doesn't say whether the admin needs to chase a
// balance payment or a passport copy.
export type BookingFollowUpType =
  | 'balance_payment' | 'document' | 'passport'
  | 'medical_declaration' | 'final_itinerary' | 'other';

export interface Enquiry {
  // The sales view supplies these flags in place of financial columns.
  sales_payment_status?: 'not_set' | 'unpaid' | 'partial' | 'paid';
  has_payment?: boolean;
  advance_short?: boolean;
  id: string;
  full_name: string;
  age?: number;
  phone: string;
  email: string;
  city?: string;
  emergency_contact?: string;
  message?: string;
  trip_id?: string;
  trip_title?: string;
  status: 'new' | 'contacted' | 'closed';
  // Only meaningful when status === 'closed'; null/undefined for a closed
  // row that predates add_closed_reason.sql or was bulk-closed without
  // picking one. See ClosedReason above.
  closed_reason?: ClosedReason | null;
  source: 'website' | 'whatsapp' | 'phone' | 'instagram' | 'walk_in' | 'other';
  is_paid: boolean;
  package_type: 'early_bird' | 'normal';
  total_amount?: number;
  // Flat rupee amount knocked off the trip's list price for this booking —
  // the admin edits this instead of typing total_amount directly; the app
  // computes total_amount := list price - discount_amount itself. Defaults
  // to 0. See add_enquiry_discount.sql.
  discount_amount: number;
  // Optional free-text note on why the discount was given (e.g. "repeat
  // customer", "referral"), kept for the record. See add_enquiry_discount.sql.
  discount_reason?: string | null;
  amount_paid: number;
  terms_accepted?: boolean;
  cancelled_at?: string | null;
  // Soft-delete marker — getEnquiries() always filters this out
  // (`.is('deleted_at', null)`), so a hard-"deleted" row never appears in
  // the admin list even though it's still physically in the table. Surfaced
  // on the type only so the live-realtime subscription in
  // useEnquiryData.ts can recognize and drop a row the instant it's
  // soft-deleted, the same way getEnquiries() already excludes it on a
  // fresh load.
  deleted_at?: string | null;
  // Why this booking was cancelled — only ever set alongside cancelled_at
  // (see CancellationReason above). Null for bookings cancelled before
  // add_cancellation_reason.sql, and cleared back to null on reactivation
  // via uncancelEnquiry(), same pattern as closed_reason.
  cancellation_reason?: CancellationReason | null;
  // Free-text detail entered alongside cancellation_reason in the Cancel
  // Booking popup — e.g. which document is missing for a visa cancellation.
  // Also cleared on reactivation.
  cancellation_notes?: string | null;
  refund_amount: number;
  created_at: string;
  updated_at: string;
  // Booking/payment lifecycle — independent of `status` above, which only
  // tracks lead follow-up (new/contacted/closed). A 'closed' lead can mean
  // either "went nowhere" or "fully paid booking"; booking_status
  // disambiguates that.
  trip_type?: 'domestic' | 'international';
  departure_date?: string; // snapshotted at booking time, doesn't move if the trip's dates change later
  booking_amount: number; // non-refundable deposit (T&C clause 1); defaults to 0 until set
  third_party_charges?: number; // manually entered at cancellation time
  is_no_show: boolean;
  booking_status?: 'booking_confirmed' | 'balance_pending' | 'fully_paid' | 'cancelled' | 'completed';
  suggested_refund_amount?: number; // auto-computed suggestion only — never authoritative, admin sets refund_amount independently
  balance_due_date?: string; // auto-derived from departure_date + trip_type, read-only
  // Group bookings: a "Group" submission from the public booking form
  // creates one row per seat, all sharing group_id/group_size. group_seq is
  // this row's 1-based position within the group. Solo bookings are always
  // group_seq = 1 with group_id/group_size left null.
  group_id?: string | null;
  group_size?: number | null;
  group_seq: number;
  // Dietary preference for meals on the trip. Optional/nullable so existing
  // rows (created before this field existed) and admin-logged enquiries
  // where it wasn't asked don't break — the public booking form itself
  // requires a choice.
  food_preference?: 'veg' | 'non_veg' | null;
  // True once a "Child Fare" Add-on (see PaymentFormFields's
  // Child Fare chip) has been added to this enquiry — lets Admin show a
  // small badge in the list/detail view without reading payment notes.
  // See add_enquiry_child_addon_flag.sql.
  has_child_addon?: boolean;
  // Which trip options this traveler took (ids from trip_options.options).
  // Set by the booking form; the DB re-validates the ids and computes
  // total_amount from them (see add_trip_packages.sql). Drives the
  // per-option headcounts in the trip finance summary.
  selected_option_ids?: string[];
  // Package the traveler picked (id + a name snapshot for display), purely
  // a label — the option ids above are what actually count.
  package_id?: string | null;
  package_name?: string | null;
  // Admin-only escape hatch from enforce_enquiry_capacity_or_waitlist() —
  // always false/omitted on the public booking form. Used when converting a
  // waitlist entry into a booking, since the seat was already accounted for
  // on the waitlist rather than being a fresh request against live capacity.
  bypass_capacity_check?: boolean;
  // Human-readable booking reference (e.g. "Ulaa-2026-000123"), assigned by
  // a DB trigger the first time amount_paid goes above 0 — see
  // add_booking_id_invoice.sql. Null until then, and never re-issued or
  // cleared afterwards (including on cancellation). Drives the "Download
  // Invoice" feature in AdminEnquiries.
  booking_id?: string | null;
  // Single derived "Booking Journey" stage — supersedes reading `status` +
  // `booking_status` together for display purposes. Computed client-side by
  // computeJourneyStage() in src/services/api.ts and written on every
  // mutating call, same pattern as status/booking_status. 'cancelled'
  // overrides every other stage. See add_booking_journey_stage.sql.
  journey_stage: JourneyStage;
  // Independent "Booking State" — active vs cancelled (CRM spec section 3).
  // Deliberately separate from journey_stage: cancelling a booking never
  // overwrites which stage it had reached (journey_stage keeps reporting
  // e.g. 'fully_paid'); booking_state is what flips to 'cancelled'.
  // cancelled_at remains the authoritative timestamp — this is a synced
  // label for filtering/display. Defaults to 'active' in the DB, so it's
  // always present on rows fetched after add_booking_state.sql. See
  // bookingState() in AdminEnquiryCommon.tsx.
  booking_state: 'active' | 'cancelled';
  // Stamped when an admin marks the traveller checked in for the trip via
  // checkInEnquiry(). Null means not checked in yet.
  checked_in_at?: string | null;
  // Reminder date for a still-warm Contacted lead that isn't ready to be
  // closed either way ("checking with family, call back Aug 15") — a
  // layer on top of the Contacted stage, not a terminal status. Only ever
  // set while status === 'contacted' (see
  // supabase/migration/add_enquiry_follow_up.sql's check constraint) and
  // cleared automatically by refreshJourneyStage() in services/api.ts the
  // moment the lead moves past that stage. 'YYYY-MM-DD', no time component.
  follow_up_at?: string | null;
  // Companion time-of-day for follow_up_at above, 'HH:MM' 24-hour. Only
  // ever set alongside a follow_up_at date — see
  // add_contact_outcome.sql.
  follow_up_time?: string | null;
  // What was recorded the last time an admin logged a "Record Contact
  // Outcome" call against this lead — see ContactOutcome above,
  // ContactOutcomeModal.tsx, and recordContactOutcome() in services/api.ts.
  // Reflects only the most recent call, not a full history.
  last_contact_outcome?: ContactOutcome | null;
  last_contact_notes?: string | null;
  last_contact_at?: string | null;
  // Booking Follow-up (CRM spec section 8B) — a reminder for something that
  // needs chasing after the booking has started (balance payment,
  // passport, documents, etc.), completely separate from the Lead
  // Follow-up fields above. See canSetBookingFollowUp/bookingFollowUpStatus
  // in AdminEnquiryCommon.tsx and add_booking_follow_up.sql for the DB
  // constraint keeping the two windows from overlapping on the same row.
  booking_follow_up_at?: string | null;
  booking_follow_up_time?: string | null;
  booking_follow_up_type?: BookingFollowUpType | null;
  booking_follow_up_notes?: string | null;
}

// One row per individual payment, refund, or raised-but-uncollected invoice
// against an enquiry. This is the source of truth for enquiries.amount_paid
// / refund_amount, which are kept in sync via a DB trigger (only rows with
// status = 'paid' count towards either sum) — never write those columns
// directly once you're recording a real payment event; insert here instead.
//
// Every row doubles as an "invoice": invoice_number is assigned
// automatically on insert (e.g. 'INV-2026-00101'), and status distinguishes
// money actually collected ('paid') from an invoice that's been raised but
// not yet paid ('pending') — e.g. a balance/installment invoice generated
// ahead of collection, or an extra charge not yet settled. See
// add_invoice_generation.sql.
export interface Payment {
  id: string;
  enquiry_id: string;
  amount: number;
  payment_type: 'booking_amount' | 'balance' | 'installment' | 'refund' | 'full_payment' | 'advance' | 'addon';
  payment_method?: string;
  // Bank/UPI transaction reference, manually entered by the admin — N/A for
  // cash. Distinct from invoice_number (Ulaa's own auto-assigned per-
  // transaction identifier). See add_payment_utr_reference.sql.
  utr_number?: string | null;
  paid_at: string;
  notes?: string;
  created_at: string;
  invoice_number?: string | null;
  status: 'paid' | 'pending';
}

// =============================================
// Activity Timeline (CRM spec section 14)
// =============================================
// One immutable row per meaningful action taken on an enquiry/booking —
// never updated or deleted after insert (see add_activity_log.sql and
// logActivity() in services/api.ts). `action` is a short, already-formatted
// label ("Advance received", "Checked In", ...); `details` is an optional
// one-line elaboration ("₹5,000 via UPI"). Deliberately just two free-text
// columns rather than a typed enum + structured payload — the timeline is
// read-only display, not something other code branches on, so a rigid
// schema would add ceremony without adding safety.
export interface ActivityLogEntry {
  id: string;
  enquiry_id: string;
  action: string;
  details?: string | null;
  created_at: string;
  // Who caused it, stamped by the database (see add_activity_actor_and_notification_reads.sql).
  // Empty for website submissions and for rows written before that migration.
  actor_email?: string | null;
  actor_role?: 'admin' | 'sales' | null;
}

export interface AdminNotification {
  id: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  is_read: boolean;
  created_at: string;
}

export interface Testimonial {
  id: string;
  name: string;
  photo?: string;
  review: string;
  rating: number;
  destination?: string;
  // Which trip / booked traveller this review is from. Set when the admin
  // picks them in the Add Testimonial popup; null for older or manually
  // typed testimonials. See add_testimonial_trip_traveller_link.sql.
  trip_id?: string | null;
  enquiry_id?: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  description: string;
  images?: string[];
  // Optional icon-library key (see src/constants/tripHighlightIcons.ts), e.g.
  // "coffee" or "paw-print". Shown in the day's badge on the trip page and
  // in admin; falls back to just showing the day number when unset.
  icon?: string;
  // Optional bulleted sub-items for this day (e.g. "Breakfast at the resort",
  // "Guided trek to the viewpoint") — same "heading + bullets" pattern used
  // by TripIncludedGroup, shown below the day's description when present.
  bullets?: string[];
}

export interface FAQ {
  question: string;
  answer: string;
}

// =============================================
// Cancellation Policy (editable per-trip via Admin)
// The day thresholds below are what typically change from trip to trip
// (domestic vs international, different vendors, etc). Each tier describes
// the refund treatment for cancellations made in a given window before
// departure. Tiers should be ordered from the most days-before-departure to
// the fewest — the editor and display both assume that order.
// =============================================
export interface CancellationTier {
  // Minimum days-before-departure required to fall in this tier (inclusive).
  // null = no lower bound, i.e. this is the closest-to-departure tier
  // ("Within X days of departure").
  min_days: number | null;
  // Maximum days-before-departure for this tier (inclusive).
  // null = no upper bound, i.e. this is the furthest-out tier
  // ("More than X days before departure").
  max_days: number | null;
  description: string;
}

export interface CancellationPolicy {
  // Days before departure the remaining balance is due.
  payment_due_days: number;
  // Refund windows for participant-initiated cancellations, ordered furthest
  // to nearest departure.
  tiers: CancellationTier[];
  // Approved refunds are processed within this many working days.
  refund_min_days: number;
  refund_max_days: number;
}

export interface BookingFormData {
  referral_code?: string;
  full_name: string;
  age: number;
  phone: string;
  email: string;
  city: string;
  emergency_contact: string;
  message?: string;
  trip_id?: string;
  trip_title?: string;
  terms_accepted: boolean;
  food_preference: 'veg' | 'non_veg';
  // Optional package choice — ids only; the server prices it (see
  // add_trip_packages.sql), the client never sends an amount.
  package_id?: string | null;
  selected_option_ids?: string[];
}

// Not part of BookingFormData itself (that's the react-hook-form-managed
// fields, one shared set of details per seat in a group) — this is the
// separate "how many seats" choice the form also collects alongside it.
export type BookingMode = 'solo' | 'group';

// A snapshot of everything the user has typed/picked into BookingForm so
// far, whether or not it's been submitted yet. Lets the page that owns the
// booking modal (TripDetailPage) hold onto an in-progress entry across the
// modal being closed and reopened — see BookingForm's initialDraft /
// onDraftChange props. All text fields are plain strings (matching what
// the inputs actually hold), not the parsed/typed shape BookingFormData
// expects on submit.
export interface BookingFormDraft {
  bookingMode: BookingMode;
  groupSize: number;
  groupVegCount: number;
  foodPreference: 'veg' | 'non_veg' | null;
  // Package picked for a solo booking / per-package headcounts for a group
  // (package id -> people). Absent on drafts saved before packages existed.
  packageId?: string | null;
  groupPackageCounts?: Record<string, number>;
  full_name: string;
  age: string;
  phone: string;
  email: string;
  city: string;
  emergency_contact: string;
  message: string;
  terms_accepted: boolean;
}

// =============================================
// Waitlist (sold-out trips)
// =============================================
export interface WaitlistEntry {
  id: string;
  trip_id: string;
  trip_title?: string;
  full_name: string;
  phone: string;
  email: string;
  age?: number | null;
  city?: string | null;
  emergency_contact?: string | null;
  food_preference?: 'veg' | 'non_veg' | null;
  message?: string;
  status: 'waiting' | 'notified' | 'converted' | 'declined' | 'expired';
  notified_at?: string | null;
  // Set automatically alongside notified_at whenever an offer goes out
  // (updateWaitlistStatus('notified')) — see WAITLIST_OFFER_WINDOW_HOURS in
  // services/api.ts. Cleared if the entry moves back to 'waiting' (offer
  // withdrawn) or forward to 'converted'/'declined'/'expired'. Purely
  // advisory: nothing auto-expires the row on its own, an admin still has
  // to act (convert, decline, or explicitly mark Expired) — see
  // add_waitlist_offer_expiry.sql.
  offer_expiry?: string | null;
  // Legacy single-conversion field — no longer written to (superseded by
  // converted_enquiry_ids below), kept only so old rows still type-check.
  converted_enquiry_id?: string | null;
  // Every enquiry converted from this waitlist signup so far. For a group
  // entry (group_size > 1), this can hold fewer entries than group_size
  // while the rest of the group is still waiting — status only becomes
  // 'converted' once this array covers the whole group.
  converted_enquiry_ids?: string[] | null;
  created_at: string;
  // How many seats this signup needs. Null/1 = solo. Set when someone
  // joins the waitlist because their group didn't fit in the remaining
  // seats — a group entry only counts as "ready to convert" once at least
  // this many seats are free, not the moment any single seat opens up.
  group_size?: number | null;
}

export interface WaitlistFormData {
  referral_code?: string;
  full_name: string;
  phone: string;
  email: string;
  age?: number | null;
  city?: string | null;
  emergency_contact?: string | null;
  food_preference?: 'veg' | 'non_veg' | null;
  message?: string;
  trip_id: string;
  trip_title?: string;
  group_size?: number | null;
}

// =============================================
// About Page (editable via Admin)
// =============================================

export interface AboutHaveYouEverItem {
  text: string;
  /** Icon library key (see constants/tripHighlightIcons.ts). Optional for legacy items saved before the picker existed. */
  icon?: string;
}

export interface AboutWelcomeItem {
  icon: string;
  title: string;
  description: string;
}

export interface AboutWhyDifferentCard {
  heading: string;
  description: string;
  /** Optional image shown on the card — either uploaded or a pasted external URL (e.g. Unsplash). */
  image?: string;
}

export interface AboutJourneyStep {
  heading: string;
  description: string;
  /** Icon-library key (see constants/tripHighlightIcons.ts). Falls back to a default rotation if unset. */
  icon?: string;
}

export interface AboutFounderSocialLink {
  platform: string;
  url: string;
}

// =============================================
// Cinematic home hero, stored under the existing home_hero content key.
// Legacy carousel records are migrated by constants/home-hero.ts.
// =============================================
/** Extra hero film (videos 2 to 4). Same fields as the first video. */
export interface HomeHeroClip {
  video_url: string;
  mobile_video_url: string;
  poster_url: string;
  mobile_poster_url: string;
}

export interface HomeHeroContent {
  schema_version: 3;
  video_enabled: boolean;
  autoplay: boolean;
  loop: boolean;
  /** How many videos play one after another (1–4). */
  video_count: 1 | 2 | 3 | 4;
  /** Videos 2 to 4 (video 1 uses the fields below). */
  extra_clips: [HomeHeroClip, HomeHeroClip, HomeHeroClip];
  media_source: 'assets' | 'url';
  video_url: string;
  mobile_video_url: string;
  poster_url: string;
  mobile_poster_url: string;
  eyebrow: string;
  heading_line1: string;
  heading_highlight: string;
  heading_line2: string;
  subheading: string;
  cta_label: string;
  gallery_enabled: boolean;
  gallery_label: string;
  footer_text: string;
}

export interface AboutContent {
  // 1. Hero Banner
  hero: {
    image: string;
    mobile_image: string;
    heading: string;
    subheading: string;
    cta_label: string;
    cta_url: string;
  };
  // 2. Our Story
  our_story: {
    sub_heading: string;
    heading: string;
    description: string;
    image: string;
  };
  // 3. To Unforgettable Journeys (contains Have You Ever... and Welcome to Ulaa)
  journey_intro: {
    /** Small italic line above the heading, e.g. "From Worries" */
    sub_heading: string;
    /** Main heading, e.g. "To Unforgettable Journeys" */
    heading: string;
    /** Supporting sentence under the heading, e.g. "We turn your travel worries into beautiful experiences." */
    description: string;
    have_you_ever: {
      heading: string;
      items: AboutHaveYouEverItem[];
    };
    welcome_to_ulaa: {
      heading: string;
      subheading: string;
      items: AboutWelcomeItem[];
    };
  };
  // 5. Why Ulaa is Different (up to 6 cards)
  why_different: {
    /** Small script line above the heading, e.g. "Beyond the Ordinary" */
    sub_heading: string;
    heading: string;
    subheading: string;
    cards: AboutWhyDifferentCard[];
  };
  // 6. Our Community
  community: {
    /** Small script line above the heading, e.g. "Together We Thrive" */
    sub_heading: string;
    heading: string;
    subheading: string;
    photos: string[];
  };
  // 7. Statistics (Girls Travelled, Trips Completed, Destinations)
  // The three numbers are always derived live from real completed-trip data
  // (see AboutPage.tsx / CompletedTripsPage.tsx) — only the labels below are
  // admin-editable, and are shared by both pages so they always match.
  stats: {
    girls_travelled: number;
    destinations: number;
    friendships_made: number;
    avg_trip_rating: number;
    /** Label under the "girls travelled" number, e.g. "Girls travelled" */
    girls_travelled_label: string;
    /** Label under the "trips completed" number, e.g. "Trips completed" */
    trips_completed_label: string;
    /** Label under the "destinations" number, e.g. "Destinations" */
    destinations_label: string;
  };
  // 8. What Our Girls Say — fetched from existing Testimonials module
  testimonials: {
    /** Small script line above the heading, e.g. "Stories That Inspire" */
    sub_heading: string;
    heading: string;
    subheading: string;
  };
  // 9. Your Ulaa Journey (5 steps)
  journey: {
    /** Small script line above the heading, e.g. "One Step Closer" */
    sub_heading: string;
    heading: string;
    subheading: string;
    steps: AboutJourneyStep[];
  };
}

// =============================================
// Meet the Founder (editable via its own Admin tab, stored under the
// 'founder' site_content key). Previously nested inside AboutContent, now
// its own shared source so the Home page, About page, and Upcoming Trips
// page all read/render the exact same data instead of each keeping their
// own copy.
// =============================================
export interface FounderContent {
  photo: string;
  name: string;
  designation: string;
  description: string;
  social_links: AboutFounderSocialLink[];
}

// =============================================
// Trip Leaders (editable via their own Admin tab, stored in the
// `trip_leaders` table). Unlike Founder above — a single shared record
// under one `site_content` key — Trip Leaders is a directory of multiple
// people, each with the same shape of details as the founder (photo, name,
// designation, bio, social links), so an admin can add/edit/remove leaders
// and later assign one to any individual trip. Same CRUD-list shape as
// Testimonial (id/is_published/sort_order/created_at) rather than the
// content-editor shape FounderContent uses.
// =============================================
export interface TripLeader {
  id: string;
  name: string;
  photo?: string;
  designation?: string;
  description: string;
  social_links: AboutFounderSocialLink[];
  is_published: boolean;
  sort_order: number;
  created_at: string;
}

// =============================================
// Why Ulaa / "Why Choose Us" cards (editable via Admin)
// =============================================
interface WhyUlaaFeature {
  image: string;
  title: string;
  description: string;
}

export interface WhyUlaaContent {
  sub_heading: string;
  heading: string;
  subheading: string;
  features: WhyUlaaFeature[];
}

// =============================================
// Testimonials section heading text (editable via Admin)
// =============================================
export interface TestimonialsSectionContent {
  sub_heading: string;
  heading: string;
  subheading: string;
}

// =============================================
// Home page bottom "Ready for your next adventure?" banner (editable via
// Admin, stored under the 'cta_banner' site_content key). Previously
// hardcoded text/image in CTASection.tsx.
// =============================================
export interface CtaBannerContent {
  image: string;
  /** Small script tagline above the heading, e.g. "Your Adventure Awaits" */
  eyebrow: string;
  heading_line1: string;
  /** Middle segment rendered in the accent color + italic, e.g. "next adventure?" */
  heading_highlight: string;
  subheading: string;
  primary_label: string;
  secondary_label: string;
}

// =============================================
// Trip CTA button text (editable via the Home Page admin's "Button Naming" tab).
// Drives the main "Pack Your Bags" style buttons on TripDetailPage AND the
// equivalent CTA button on the generated trip itinerary PDF, so an admin
// only has to change the wording in one place for it to show everywhere.
// =============================================
export interface ButtonLabelsConfig {
  /** Shown on the main booking CTA when seats are available, e.g. "Pack Your Bags". */
  primaryCta: string;
  /** Shown on the same CTA once the trip is full, e.g. "Join Waitlist". */
  waitlistCta: string;
}

// =============================================
// Creator Rate Calculator (Admin tool)
// =============================================
/** One row of the "Final Commercials" table produced by the calculator —
 *  Non-Collab Reel / Collab Tag Reel / Feed Post / Story / Ad Rights. */
export interface CreatorRateAsset {
  asset: string;
  min: number;
  max: number;
  pricing_logic: string;
}

/** A saved run of the Creator Rate Calculator — both the raw inputs and
 *  every derived output, so a past quote is fully reproducible even if the
 *  underlying niche benchmarks or multiplier tiers change later. */
export interface CreatorRateCalculation {
  id: string;
  creator_name?: string | null;
  instagram_handle?: string | null;
  phone?: string | null;
  follower_count: number;
  reel_views: number[];
  niche: string;
  avg_views: number;
  view_follower_ratio: number;
  niche_cpv: number;
  quality_multiplier: number;
  base_rate: number;
  min_reel_rate: number;
  max_reel_rate: number;
  final_commercials: CreatorRateAsset[];
  notes?: string | null;
  created_at: string;
}

/** Shape needed to save a new calculation — everything except id/created_at,
 *  which the database assigns. */
export type CreatorRateCalculationInput = Omit<CreatorRateCalculation, 'id' | 'created_at'>;

// =============================================
// Creator Collaboration & Income Tracker (Admin tool)
// =============================================
/** One brand deal. Only entered values are stored; month, totals, balance,
 *  payment status and ad-rights expiry are derived in collabTrackerCalc.ts. */
export interface CreatorCollaboration {
  id: string;
  brand_name: string;
  campaign_name?: string | null;
  contact_person?: string | null;
  deliverables?: string | null;
  /** YYYY-MM-DD. Decides which month the deal counts toward. */
  go_live_date?: string | null;
  content_link?: string | null;
  /** 'Paid' (cash), 'Barter' (product / service only) or 'Hybrid' (cash plus product / service). */
  deal_type: string;
  collaboration_fee: number;
  /** What the brand gives in exchange, e.g. "2-night resort stay". */
  barter_item?: string | null;
  /** Retail value of the barter in INR. Tracked apart from the cash fees, never added to them. */
  barter_value: number;
  /** 'Not Received' | 'Received' */
  barter_status: string;
  barter_received_date?: string | null;
  ad_rights: string;
  ad_rights_type?: string | null;
  ad_rights_duration?: string | null;
  ad_rights_fee: number;
  usage_start_date?: string | null;
  usage_status: string;
  renewal_fee: number;
  /** Your own money spent boosting this collab's content. A cost: never part of the deal value or balance. */
  ad_spend: number;
  advance_received: number;
  other_payments_received: number;
  payment_due_date?: string | null;
  payment_date?: string | null;
  exclusivity_period?: string | null;
  remarks?: string | null;
  created_at: string;
  updated_at: string;
}

export type CreatorCollaborationInput = Omit<CreatorCollaboration, 'id' | 'created_at' | 'updated_at'>;

/** A brand / PR contact in the tracker's Brand Database tab. */
export interface CreatorCollabBrand {
  id: string;
  brand_name: string;
  contact_person?: string | null;
  email?: string | null;
  phone?: string | null;
  instagram_handle?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export type CreatorCollabBrandInput = Omit<CreatorCollabBrand, 'id' | 'created_at' | 'updated_at'>;

// =============================================
// Invoice Generator (Admin tool)
// =============================================
/** One saved line item on an Invoice Generator invoice — same shape as
 *  InvoiceGeneratorLineItem in src/utils/invoiceGeneratorPdf.ts, minus the
 *  client-only `id` used as a React list key. */
interface InvoiceGeneratorRecordItem {
  description: string;
  subDescription: string;
  amount: number;
}

/** A saved run of the standalone Admin → Invoice Generator tool — the full
 *  form contents, so a past invoice can be reloaded to reuse (same client,
 *  bank details, etc.) or re-downloaded as an identical PDF later. */
export interface InvoiceGeneratorRecord {
  id: string;
  /** Server-assigned by the assign_invoice_generator_number() trigger —
   *  never edited by the admin, and never sent by the client (the trigger
   *  overwrites whatever's in the insert payload). */
  invoice_number: string;
  /** The invoice's position in the series (1, 2, 3…), same trigger. Also
   *  server-assigned/overwritten. */
  invoice_seq: number;
  invoice_number_prefix: string;
  invoice_title: string;
  invoice_subtitle: string;
  billing_company_name: string;
  billing_address: string;
  /** 'YYYY-MM-DD' */
  invoice_date: string;
  items: InvoiceGeneratorRecordItem[];
  bank: {
    accountNumber: string;
    ifscCode: string;
    bankName: string;
    accountHolderName: string;
    gpayNumber: string;
  };
  signatory_name: string;
  total: number;
  created_at: string;
}

/** Shape needed to save a new invoice — everything except id/created_at,
 *  which the database assigns. invoice_seq is also database-assigned (by
 *  the same trigger that assigns invoice_number) so it's omitted too;
 *  invoice_number itself is still sent along with the rest of the save
 *  payload for convenience, but the trigger overwrites it regardless. */
export type InvoiceGeneratorRecordInput = Omit<InvoiceGeneratorRecord, 'id' | 'created_at' | 'invoice_seq'>;
