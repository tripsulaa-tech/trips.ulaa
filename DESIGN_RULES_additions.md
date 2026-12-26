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

## Meet the Founder (Home and About)

- The block is centred on the page.
- Heading, name, intro and social link are centre-aligned.
- No button linking to the About page.
- No founder photo.
- Social links: a plain icon with no circle, then the platform name, small, in Grand Hotel (close to the Instagram wordmark). No "Follow" text.
- With more than one bio paragraph, desktop shows the rest in a second column; its text stays left-aligned.

## Phone bottom bar

- Tabs show icons only.
- The selected tab is a tinted pill that fits its icon and word, with the word on the right. The other icons share the remaining width equally.

## My Account on phones

- Avatar buttons (camera, remove) have a 44px touch area with a small visible circle, so they do not cover the photo.
- A photo that fails to load shows initials (header) or the tab icon (bottom bar).
- Section header: a plain back arrow, the section name and the help button. No dots; swipe to change section.
