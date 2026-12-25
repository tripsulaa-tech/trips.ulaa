// Shared visual shell for every overlay (dialog, sheet, banner, toast,
// offline screen, offer popup). One place for the backdrop, panel radius /
// shadow, close-button size and the stacking scale, so overlays stop
// drifting apart. Behaviour, animation, handlers and aria stay with each
// component — these are class strings only.
//
// Stacking scale (values live as --z-* tokens in globals.css @theme):
//   banner 60 < menu 70 < dialog 80 < alert 200 < sheet 300
//   < toast 310 < offline 9998
// Nav bars sit at z-40 and the mobile menu at z-[70] (the menu tier);
// dropdowns/popovers use the popover tier, above dialogs and bottom sheets.

/** Dim + blur behind an overlay. Positioning/layout stays at the call site. */
export const overlayBackdrop = 'bg-dark/60 backdrop-blur-sm';

/** Centred dialog / card panel. */
export const overlayPanel = 'bg-white rounded-2xl shadow-warm-lg';

/** Bottom-sheet panel (square bottom corners, flush with the screen edge).
 *  Add `sm:rounded-2xl` at the call site when it becomes a centred card. */
export const overlaySheetPanel = 'bg-white rounded-t-2xl shadow-warm-lg';

/** 44px round close button with a visible focus ring. Colour/hover and
 *  positioning stay at the call site. */
export const overlayCloseBtn =
  'outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 rounded-full flex items-center justify-center transition-colors';

// Alias under the name the design guard recognises for shared icon buttons.
export const ICON_BUTTON_CLOSE = overlayCloseBtn;

/** Z-index tier classes, referencing the --z-* tokens in globals.css. */
export const overlayZ = {
  banner: 'z-(--z-banner)',
  menu: 'z-(--z-menu)',
  dialog: 'z-(--z-dialog)',
  alert: 'z-(--z-alert)',
  sheet: 'z-(--z-sheet)',
  popover: 'z-(--z-popover)',
  toast: 'z-(--z-toast)',
  offline: 'z-(--z-offline)',
} as const;
