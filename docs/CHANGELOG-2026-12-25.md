# Changelog 2026-12-25

- SEO P0 live: titles/meta/OG/schema, Search Console, sitemap safeguard
- Font scale 85% to 92.5%
- Radius tiers, shadow/badge/contrast/tiny-text/focus/palette consistency
- Button system: public + admin A/B/C + components, 44/36px
- Design guard script, promoted to build failure
- Overlay shell unification + z tokens
- Type roles public batch
- Itinerary grid 3/2/1, none open, full width, equal collapsed height
- Install popup portal + z-token fix
- Radius ui-scope override removed, tiers live; broken bg-*-bg0 fixed
- Leftovers: Sunscreen typo in admin, Maybe-later calendar label, CSS audit items

## 26 December 2026

### Seats and privacy
- Visitors no longer see seat numbers, only “Filling fast” or “Sold out”.
- The booked count is no longer sent to visitors. Admin and sales still see it.
- Run order: `5_trip_availability.sql`, deploy the code, then `6_hide_booked_counts.sql`.
- A group larger than the seats left is refused by the database and joins the waitlist. The waitlist reservation is not counted in that check.
- After adding a column to `upcoming_trips`, follow the notes in `restrict_trip_finance_public_read.sql`. Keep `seats_booked` hidden from visitors.

### Fixes
- “Maybe later” only closes the offer popup.
- Equal-height day cards and the install popup position.
- A `?book=1` link opens the booking form once per visit.
- Lint errors cleared (warnings remain).

### CSS
- Phone form fields are 44px.
- Invoice generator buttons follow the standard sizes.
- Date, time, colour and select pop-ups use a new layer, `--z-popover`, above bottom sheets.
- Menus use `--z-menu`.
- 13 off-palette colours now use palette colours. Games, group tags, food marks and the favourite heart are unchanged.
- Nine shadows outside games, toasts and art details now use the standard styles.

### Still open
- “Sunglasses & Screen screen” typo (trip data, fix in admin).
- Older colours.
- Heading rules in `globals.css` still override `leading-*` and `tracking-*` (left as is on purpose).
