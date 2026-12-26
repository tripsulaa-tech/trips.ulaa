## Toolbars and icon buttons

Add this section to `DESIGN_RULES.md`.

- **Toolbar on the cream page background:** wrap its controls in one white card (`bg-white rounded-lg shadow-card p-2`), like the header card and tab bar. Don't leave controls floating on the page.
- **Icon buttons:** use `components/ui/IconButton`. It is a rounded square (`rounded-md border-2`), the same shape as the `Select` toolbar variant and the other action buttons. Never make it `rounded-full`.
- **Controls in one row:** same radius (`rounded-md`), same border (`border-2 border-background-warm`) and same height (44px on phones, 40px from `sm` up).
- **Circles** are for avatars, count badges and status dots, not for toolbar buttons.

Reference: the traveller switcher on Enquiry Details (`AdminEnquiryNavigator`).
