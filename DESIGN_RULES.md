# Ulaa design rules

Follow these for every UI change. When a rule changes, update this file in the same change.

## Action rows (admin and sales)
- **One option:** a filled button. In a profile header on phones, its left edge lines up with the name and badges, not the avatar.
- **Two options:** show both as buttons. No "⋯" menu.
- **Three or more:** show two buttons, put the rest in "⋯".
- Of the two buttons, **one is filled and the other is not** (`primary` + `outline`). The positive action is the filled one.
- When choosing the second button, pick a safe action before Delete, Cancel or Reject.
- "⋯" is square, the same height as the button beside it, with a faded border (`border-primary/30`).
- Use `components/ui/TwoActions.tsx`. Do not build this by hand.

- **Phone list cards (Trip Leaders, Completed Trips, Upcoming Trips) (exception):** one footer row under a top line. Move up / down on the left (only where order matters); publish (eye), edit (pencil) and "⋯" on the right. Plain icons, no text buttons. Everything else goes inside "⋯". Reference: `AdminTripLeaders`.

- **Sales Daily Desk rows (exception):** main button, then Call and WhatsApp as plain icons (no border or fill), then "⋯". Do not wrap these rows in `TwoActions`. Reference: `SalesDesk`.

- **Booking header row (exception):** Set Follow-up, then Share and Mail icons, then "⋯". Everything else (Download Invoice, Preview Email, Cancel, Delete) goes inside "⋯".
- All header action rows use one height: 36px on phones, 44px on larger screens. Icon buttons are squares of that size with the faded border.
- Booking ID: label, number and copy button stay on one row.

## Dialogs
- No borderless (`ghost`) buttons. Cancel is `outline`, the main action is filled.
- Confirm popups use one word: **Confirm** by default. Use **Delete** or **Discard** when something is removed or lost. Never "... anyway".

## Tabs
- Switching tabs should not move the scroll position while content loads. Hold the old height only until it arrives.
- Never force a tall or full-screen height. No empty space under short content.
- On phones, previous / next jumps straight to the section with a short fade. No long smooth scroll.
- Show the section name once: it is also the jump menu, between the arrows.
- Phone scrolling: the search box scrolls away and only the section bar stays. The bottom bar hides on scroll down. A page with its own scroll box marks it `data-scroll-root`.

## Lists and cards
- Move and delete icons inside forms and cards are plain: `text-primary`, no border, at least 44px to tap.
- On phones, a single "Add" action is the floating "+" button (`components/ui/AddFab.tsx`). Desktop keeps the text button.

## Menus and popups
- Opening one must not change the page behind it: the header stays put and nothing shifts or scrolls. The scroll lock is handled in `styles/globals.css`.

## Toolbars (previous / picker / next / filter)
- One white bar, like the tab bar: `bg-white rounded-lg p-1 shadow-card`.
- No outlines inside the bar. Arrow and filter buttons are transparent with `text-primary` icons; hover is `bg-background-warm`.
- Only the picker is tinted (`bg-background-warm`, semibold). The tint is 32px high, shorter than the bar; the tap area stays 44px.
- An applied filter is a filled brand button (`bg-primary text-white`).
- A picker beside filter chips never runs past the card on phones: it takes the space left (`flex-1 min-w-40`), with its fixed width only from `sm` up. Chips on that row are 44px high on phones, the same as the picker.
- Reference: `AdminEnquiryNavigator`.

- Trip pricing order: Total Seats, Seats Filled, Advance (three across); then Trip Type, Regular Price; Strikeout, Early-Bird; Early-Bird Seats, Early-Bird Till.

## Editable list rows
- One row each: icon only, the text box taking the remaining width, then Move up, Move down and Delete side by side (no "⋯").
- Dates in half-width fields stay on one line.
- Never let the text get cut off to make room for controls. The "Add" button sits above the list.
- Lists of tall cards (trip Options and Packages): the new card's first field takes focus.

## Amount lists (trip organiser expenses, other trip costs)
- One row each: name, amount (₹), delete. No card per line and no repeated amount.
- The total sits on the right of the section heading.
- Quick-add chips are one line that scrolls sideways, above the rows. A chip already in the list is hidden; "Custom line" stays.
- A chip focuses the new amount; "Custom line" focuses the new name.
- A choice per line (Lump sum / Per traveler / Selected people) is a slim joined bar under the row. Show headcount and the worked-out total only when the choice needs them, never an empty "Not needed" box.
- A single payee (On-Ground Agency) uses the same shape: name and amount in one row, the choice bar below, the total beside the heading.

## Section headings and empty states
- A heading may have one small line under it (a few words), never a paragraph.
- Card header controls (Default, Popular, arrows, delete) stay on one row on phones.
- Default and Popular share one height (36px on phones, 44px larger) and use `cardTextBtn`. Move and delete beside them are plain icons (`cardIconAction`, or `<ReorderArrows />`).
- An empty list shows one short line or just the "Add" button, never a tall box.

## Filter sheets (phones)
- Keep scrolling short: one line of chips per filter, scrolling sideways. Never wrap to a second line.
- Leave out options with 0 results (keep "All" and the applied one). Hide a filter that has nothing to choose.
- 12px between filters, 4px between a label and its chips.

## Badges
- All badges in a row are the same height, tappable ones included. Enlarge the tap area invisibly, not the badge.

## Icon buttons
- The visible circle may be small (28px), but the tap area stays at least 44px.
- The icon sits in the centre of its hover background: every icon-only button has `inline-flex items-center justify-center` (padding and `min-w-*` alone leave the icon off to the left).
- Controls on a photo (remove, move) are 28px dark rounded squares, all one size, with a 44px tap area. Remove is always visible on phones.

## Forms
- Keep forms compact: 12px between rows, and no reserved blank line above labels.
- Short fields sit two per row, on phones too. Long text areas and addresses take the full row.
- One-line text (eyebrow, short heading, label) is an `input`, never a tall box. Use a `textarea` only for paragraphs or headings that keep line breaks, and do not set a fixed height on one-line fields.
- Mark required fields with `*`. Do not write "Optional". That covers labels and placeholders, including "(optional)". Small notes under a field are fine if they fit its width (about 25 characters, one line). No paragraphs, and nothing spanning the form. Keep placeholders short enough to fit half a row.
- Section headings: `text-xs font-bold uppercase tracking-[0.12em] text-primary`.
- On phones, labels are small and muted, fields in a row have equal height, and dates stay on one line.
- Choice buttons (Solo / Group, Yes / No) are one joined bar; the selected one is filled.

- Helper text anywhere in a form is one short line. No info boxes or explanations under fields, images or lists; put longer help in a `title` tooltip or leave it out. Empty states say only "No … yet."
- Before adding a note, check the label or placeholder already says it; if so, add nothing. No section intros ("The heading block shown…") and no "Leave unchecked to…". Upload hints are shape and size only, e.g. "Square, min 600px."

## Add buttons, card controls and new items
- Every "Add ..." button uses `addBtn`; every move or delete button uses `cardIconAction` (both in `components/ui/cardControls.ts`). No plain text links or bare icons. Delete is a trash icon, list rows and bullets included. The only exception is the close button drawn on top of a picture.
- That includes Add Photos, Add by URL, Add Item, Add Link, Add Step, Add Card and "Edit this leader": one size (36px, 44px tap area) and one 2px `border-primary` outline. Never write these button classes by hand; add layout classes only. Icons are 13px, regular weight, before the label: `ImageSquare` for photos, `LinkSimple` for URL, `Plus` for items.
- Every "Add" control (button, quick-add chips or typing box) sits above its list, and the new item appears first, right below it. Exception: a new package goes second, so the default does not change.
- Photos inside a list are full width and short (`aspectRatio="2/1"`), with URL and Replace on top of the picture. Say the photo size once for the section.
- Buttons and inputs on one line share one height.
- The design check reads only the `<button>` tag. A raw button styled by a shared class (`addBtn`, `cardIconAction`, `quickChip`) also writes `focus-visible:ring-2 focus-visible:ring-primary` on the tag itself.

## Contact icons (public pages)
- Footer icons use the app theme (`text-secondary`), never the `contact-*` colours.
- Coloured brand icons belong on the About page.
- The header underline (active and hover) is gold (`secondary`) on the dark header and `primary` on the light one.

## Offer popup
- It opens 1.8 seconds after the Home page or a trip page does, with no scrolling needed. Once closed, it stays closed for that tab (Home and each trip are remembered separately).
- Keep it compact: narrow card (`max-w-xs`, `sm:max-w-sm`), short photo, one bar for days left and end date, one wrapping row for Save / Plus / Filling fast, no taglines.

## Before shipping
- Run `npm run build`. It runs the contrast and design consistency checks.
