// Controls in a card header share one height: 36px on phones, 44px on larger
// screens. The invisible ::after keeps the phone tap area at 44px.
const tapArea = "relative after:absolute after:-inset-1.5 after:content-['']";

/** Plain icon button (move, delete): no border. */
export const cardIconBtn = `${tapArea} inline-flex items-center justify-center h-9 w-9 sm:h-11 sm:w-11 shrink-0 rounded-md`;

/** Text control beside them (Default, Popular). Add border and colours. */
export const cardTextBtn = `${tapArea} inline-flex items-center justify-center gap-1 h-9 sm:h-11 rounded-md border-2 px-2 sm:px-3 text-xs font-semibold whitespace-nowrap`;

/** Quick-add chip: 36px high, 44px tap area. Add border and colours. */
export const quickChip = "relative after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] inline-flex shrink-0 items-center gap-1 h-9 whitespace-nowrap rounded-md border-2 px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary";

const focusRing = 'outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';

/** Every "Add ..." button: the app's outline button, 36px high, 44px tap area. */
export const addBtn = `${tapArea} inline-flex shrink-0 items-center justify-center gap-1 h-9 rounded-md border-2 border-primary px-3 text-xs font-semibold tracking-wide whitespace-nowrap text-primary hover:bg-primary hover:text-white active:bg-primary active:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-primary ${focusRing}`;

/** cardIconBtn with its colours: ready to use for move and delete. */
export const cardIconAction = `${cardIconBtn} text-primary hover:text-primary-dark hover:bg-primary/5 disabled:opacity-30 disabled:hover:bg-transparent transition-colors ${focusRing}`;
