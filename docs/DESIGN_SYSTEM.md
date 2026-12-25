# Ulaa Design System

## Radius tiers
- Buttons/inputs: rounded-md
- Cards: rounded-lg
- Modals/sheets: rounded-2xl (sheet top-only)
- Chips/icon buttons/avatars: rounded-full
- Nothing else. Single-radius ui-scope override removed 2026-12-25.

## Buttons
- 44px min height phone, 36px desktop admin
- Button component for CTAs; structural raw buttons get focus-visible ring + 44/36
- Focus ring keyboard-only

## Colours
- Brand tokens only; status soft bg + fg text, solid fill = fg token
- bg-*-bg0 banned (guard fails build)
- Warm shadows: shadow-card, shadow-warm, shadow-warm-lg

## Type
- h1 40 / h2 28 / h3 22 / body 16 / meta 12 floor
- Desktop root scale 92.5%

## Overlays
- One shell: rounded-2xl, shadow-warm-lg, backdrop dark/60 blur, close 44px round
- Z scale: banner 60, menu 70, dialog 80, alert 200, sheet 300, toast 310, offline 9998

## Itinerary
- Desktop 3 per row full width, tablet 2, phone 1
- None expanded by default; collapsed equal height, expanded grows

## Guard
- scripts/check-design-consistency.mjs runs in build and FAILS on violations
- Consistency no exceptions, games included

## Shadows

Use `shadow-card`, `shadow-warm`, `shadow-warm-lg` or `shadow-card-hover`.

Custom shadows are allowed only for games and game pages, toast messages (the colour shows the type) and small art details.
