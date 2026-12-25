# Ulaa Design System

## Radius tiers
- Buttons/inputs/chips/pills/status badges: rounded-md (6px), admin, sales and public alike
- Cards: rounded-lg
- Modals/sheets: rounded-2xl (sheet top-only)
- Icon buttons, avatars, dots, count bubbles, progress bars: rounded-full
- Nothing else. Single-radius ui-scope override removed 2026-12-25.

## Buttons
- Secondary toolbar buttons (such as Filters): white with border-background-warm; filled only when active
- 44px min height phone, 36px desktop admin (exceptions: pagination and install popup are 36px on phones)
- Button component for CTAs; structural raw buttons get focus-visible ring + 44/36
- Focus ring keyboard-only
- Three styles: primary (filled, main action), outline (second action), text/ghost (small action)
- No soft-tint action buttons; soft tint is for chips and selected states only
- WhatsApp, Call and Email actions use theme colours, never brand greens or blues. Icon buttons: bg-primary/10 text-primary. Labelled buttons: bg-primary text-white
- Special controls keep their own look: section tabs, filter chips, round icon buttons

## Forms
- Dropdowns, date and time pickers: use Select/AppSelect, DatePicker and TimePicker (no native ones). One look: white, rounded-md, 2px warm border, primary border when open
- Bulk selection uses a themed checkbox (accent-primary), not a "Select all" button
- Booking and contact forms share components/ui/formStyles.ts: label above the field, no icons inside

## Contact icons
- Theme primary for Call, WhatsApp, Email and Instagram (the Google sign-in mark keeps its own colours)
- Floating buttons (+ and back to top) sit above the bottom menu and the phone pagination, never over them

## Carousels
- One pager everywhere: SlidePager (small dots + "1 of 6"), no prev/next arrows

## Colours
- Brand tokens only; status soft bg + fg text, solid fill = fg token
- bg-*-bg0 banned (guard fails build)
- Warm shadows: shadow-card, shadow-warm, shadow-warm-lg

## Badges
- Menu number badges: round, bright bg-badge-urgent / bg-badge-good, white 1px ring
- Outlined chips (such as Take): 1px border

## Type
- Cursive (font-script) lines: 22px phone, 30px from 640px, 36px from 768px
- Heading under a cursive line (script-title): 20px phone, 36px from 640px, 48px from 768px
- Paragraph and section intro text is 16px (text-base) at every screen size, never text-lg or larger
- h1 40 / h2 28 / h3 22 / body 16 / meta 12 floor
- Desktop root scale 92.5%

## Overlays
- One shell: rounded-2xl, shadow-warm-lg, backdrop dark/60 blur, close 44px round
- Z scale: banner 60, menu 70, dialog 80, alert 200, sheet 300, toast 310, offline 9998

## Itinerary
- Desktop 3 per row full width, tablet 2, phone 1
- None expanded by default; collapsed equal height, expanded grows

## Phone patterns
- Selection bar: the All checkbox, Bulk Edit, Delete and Clear are equal width (6.5rem), 44px tall, one line each, 2px warm border
- All selects the current page only
- Pagination: arrows and page numbers on top, "Showing X–Y of N" below, 36px buttons, not sticky. Changing page returns to the first card
- Floating buttons (+ and back to top) stay above the bottom menu and the pagination
- Install popup: rounded-lg, 36px buttons
- Trip card enquiry shortcut: slim chip "N open enquiries · N yours ›" with a larger invisible tap area

## Guard
- scripts/check-design-consistency.mjs runs in build and FAILS on violations
- Consistency no exceptions, games included

## Shadows

Use `shadow-card`, `shadow-warm`, `shadow-warm-lg` or `shadow-card-hover`.

Custom shadows are allowed only for games and game pages, toast messages (the colour shows the type) and small art details.
