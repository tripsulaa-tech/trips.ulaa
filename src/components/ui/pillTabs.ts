// One look for every tab bar and segmented switch in the admin and sales pages (the Reports "All Time / This Month /
// Last 30 Days" switch is the reference): a rounded container, the active option as a solid brand-colour pill.
//   pillGroup       on the cream page background (white container with a soft shadow)
//   pillGroupInset  inside a white card (warm-grey container, no shadow)
//   pillBtn(on)     each option; add count badges or icons as children
export const pillGroup = 'inline-flex max-w-full items-center gap-1 bg-white rounded-lg p-1 shadow-card';
export const pillGroupInset = 'inline-flex max-w-full items-center gap-1 bg-background-warm rounded-lg p-1';
export const pillBtn = (on: boolean) =>
  'shrink-0 whitespace-nowrap inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 text-xs sm:text-sm font-button font-semibold transition-colors ' +
  (on ? 'bg-primary text-white' : 'text-dark-muted hover:text-dark');
