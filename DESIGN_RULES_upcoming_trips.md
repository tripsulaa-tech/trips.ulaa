## Upcoming Trips card (sales login, `src/admin/AdminSalesTrips.tsx`)

Card order, top to bottom:

1. Trip title on the left; seats badge at the right end (`12/15 left`, or `Sold out`), with "Coming soon" beside it when it applies.
2. Photo, with price and the open enquiries link beside it.
3. Location row, then date row (date range · duration). Both icons use the theme colour (`text-primary`).
4. Seats progress bar and payment terms.
5. Actions in one row under a divider: WhatsApp, Share, Itinerary PDF. Each is an icon plus label in the theme colour (`text-primary`), with no box or fill, split by thin vertical lines, at least 44px tall.

Add enquiry:

- Phones: floating button (`AddFab`). It pre-selects the trip only when one trip is listed.
- `sm` and up: icon button in the card's action row, pre-selecting that trip.
- The list keeps bottom padding on phones so the floating button doesn't cover the last card.

## Enquiries payments summary (`src/admin/enquiries/AdminEnquiries.tsx`)

- Phones: Total Amount, Collected, Pending and Cancel Extra share one row, spread across the card. They may wrap when space is too narrow, such as beside the View Trip Details button.
- `sm` and up: the fourth label reads "Extra (Cancellation)".

## Enquiry card, sales login only (`src/admin/enquiries/SalesEnquiryCardHeader.tsx`)

The card answers: who, what next, by when. Admin cards don't change.

- Line 1: name, then the next reminder (`2 days late`, `Today`, or the date).
- Line 2: trip and start date, plus `N people` for groups.
- Line 3: one stage label, a payment label only if the stage doesn't already say it, `Take` or `With <name>` when the lead isn't yours, then small round Call and WhatsApp buttons (32px, 16px icon, 44px tap area).
- Expanded view repeats nothing from the card (no Call/WhatsApp tiles, trip row or owner chip). Phone and email are separate tappable rows with the same icon + label style as Age and Food. It also shows package, child add-on, referral chips, age, food, payment and actions. The trip line wraps in full when open.
- No row numbers.
- Default order: overdue, today, new enquiries, everything else, completed last. Groups stay together. A chosen column sort takes over.

## Daily Desk card, sales login only (`src/admin/SalesDesk.tsx`)

- Line 1: name, then `N days late`, `Today 18:00`, a date, `New`, `Waiting 24h+` or `No callback`.
- Line 2: trip and departure date.
- Line 3: one stage label, plus `Take` or `With <name>` when the lead isn't yours.
- Line 4, if there is one: the booking reminder type, or the last contact note, cut to one line.
- Actions: main button, small round Call and WhatsApp (as on the enquiry card), menu.
- Phone number, booking ID and full history are in View details. Waitlist rows and admin cards don't change.
- Mine, Unclaimed and Team use the month-filter pill from the public trips page, with a round count badge.

## Segmented switches (all admin and sales pages)

- The container keeps `p-1`. Inside the selected pill, phone side padding is `px-4` so the space beside the text matches the space above and below it (44px pill). Start from `pillBtn` in `src/components/ui/pillTabs.ts`. Full-width tab rows that share the width keep their own tighter sides.

## “How it works” popups

- One scrolling page: small section headings, icon-in-circle steps with a bold title and one short line, one tinted section, then short bullet notes. Use the parts in `src/components/ui/GuideParts.tsx`. Used by the Daily Desk and by My Account when signed in.

## Contact icon

- Contact uses the `Headset` icon (headphones with a mic), never plain headphones: bottom bar, footer links and the My Account “Contact us” row.
