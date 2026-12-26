## My Account on phones: Profile menu

Applies to `src/pages/my-account/MobileView.tsx` (below the desktop breakpoint). Desktop is unchanged.

**Order, top to bottom**
1. Centred title "Profile".
2. Profile card: avatar with photo editor, name, email.
3. Balance-due alert, only when something is due.
4. Grouped rows: **My trips** (Upcoming, Past, Cancelled, Waitlist), **Account** (Manage profile, Saved travellers, Payments, Trip photos, Notifications), **Support** (How My Account works, Contact us, About us).
5. Message us on WhatsApp, then Sign out.

**Rows**
- One row is one white card: `rounded-lg`, `shadow-card`, at least 52px tall, 8px apart.
- Icon on the left (20px, `text-primary`), label (`text-body`, semibold), optional value (`text-xs`, muted), `CaretRight` on the right.
- Use `MenuRow` inside `MenuGroup`. Add a row only for a feature that exists.
- Group labels: `text-meta`, uppercase, semibold, `text-dark-muted`.

**Sections opened from a row**
- Top bar: back arrow (returns to the menu), section title, ⓘ help.
- Trip lists keep the four filter tiles, which stick to the top. Swipe still moves between tabs.
- Coming back to `/me` in the same browser session reopens the last section; with none picked, the menu shows.
