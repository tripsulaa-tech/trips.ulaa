# ULAA design rules

## Page headers

### Wave header (Home only)

- Headline on the left, video inside the flowing wave shape on the right, "Why Ulaa" bar overlapping the bottom.
- Below `lg` the six "Why Ulaa" items are a flat 3 × 2 grid: no card or shadow, white icon circles, extra space before the next section.
- The navbar has no backing at the top of the page and gets one after scrolling.

### Photo banner (Upcoming Trips, Completed Trips)

- Full-width photo with a dark overlay and centred white text. Height: `h-96`, `md:h-[28rem]`.
- Both pages: straight edges, no curves (`flat` in `BrowseShell`); the search strip sits below the banner and does not overlap it.
- Completed Trips order: banner, stats, "Our Stories" heading, search strip, albums (`introFirst` in `BrowseShell`).

## About page: "Why ULAA is Different"

- Compact section: `py-8`, `sm:mb-6` under the heading, `sm:gap-4` between cards.
- Card shape: 4:3 on phones, 16:10 from `sm`, 2:1 from `lg`.

## My Account on phones: Profile menu

Phones only (`MobileView`); desktop keeps its own layout.

- Menu order: centred "Profile" title, profile card (photo, name, email), balance alert only when due, then the groups **My trips**, **Account** and **Support**, then Sign out. No WhatsApp button in the page: the floating one covers it.
- Rows: one white card each (`rounded-lg`, `shadow-card`, min 52px, 8px apart): 20px `text-primary` icon, semibold label, optional muted value, `CaretRight`. Add a row only for a feature that exists.
- Group labels: `text-meta`, uppercase, semibold, `text-dark-muted`.
- **A row opens only its own content**, under a sticky bar with back arrow, title and help. No filter tiles, no swiping between sections, no other section's cards, no Sign out block.
- Notifications is its own screen, not part of Manage profile.
- No explanatory text inside a section (intro paragraphs, motivation boxes, gesture hints, notes under buttons). Explanations belong in the ⓘ help.
- ⓘ help sheet: title matches the screen, one short numbered point per soft box (`bg-background`), full-width "Got it", then "Show full tour" as a plain button.
- One exception: a single short hint (under 8 words, `text-xs`, muted) below a form heading.
- Placeholders never show a real number or address; they must not look like a filled value.
- Screens opened from a row: white page, **no cards**; a thin `background-warm` line between items. Mark a card `account-card` (and inner padded parts `account-pad`) so `.account-flat` flattens it. Menu rows stay cards.
- Empty screen: the message is centred vertically and horizontally, with no divider (`account-empty`).

## Meet the Founder (Home and About)

- Phones: everything centred, in the order heading, name, role, intro, rest of the bio, social links.
- From `lg`: name, intro and social links on the left; the rest of the bio on the right, left-aligned.

## Sales login: Profile screen (`/admin/profile`)

- Bottom bar (phones): Desk, Enquiries, Dashboard, Trips, **Account**. No initial or menu button in the top bar. Admins keep the menu; desktop keeps the sidebar.
- Same row style as the customer Profile menu. List **only what the bottom bar does not have**: My Earnings, Waitlist, Change password, View website, Sign out.
- The Account badge counts what is waiting inside (earnings to be paid and waitlist). Tapping Account again goes back to the previous page.

## Sales login: upcoming trips only

- Enquiries, Daily Desk (including the Team count), Dashboard and the bottom-bar counts show trips starting today or later, plus general enquiries with no trip. Admins see all.
- One rule, one place: `upcomingEnquiries()` in `src/admin/salesQueues.ts`.
