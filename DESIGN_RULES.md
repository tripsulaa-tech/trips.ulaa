# ULAA design rules

## Page headers

### Wave header (Home only)

- Headline on the left, video inside the flowing wave shape on the right, "Why Ulaa" bar overlapping the bottom.
- The navbar has no backing at the top of the page and gets one after scrolling.

### Photo banner (Upcoming Trips, Completed Trips)

- Full-width photo with a dark overlay and centred white text. Height: `h-96`, `md:h-[28rem]`.
- Both pages: straight edges, no curves (`flat` in `BrowseShell`); the search strip sits below the banner and does not overlap it.
- Completed Trips order: banner, stats, "Our Stories" heading, search strip, albums (`introFirst` in `BrowseShell`).

## About page: "Why ULAA is Different"

- Compact section: `py-8`, `sm:mb-6` under the heading, `sm:gap-4` between cards.
- Card shape: 4:3 on phones, 16:10 from `sm`, 2:1 from `lg`.
