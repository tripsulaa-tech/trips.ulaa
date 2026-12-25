/**
 * One shape for every action button on the account page, so they all line up:
 * same 44px height, a single line of text (never wraps), icon + label centred.
 *
 * The tones are deliberately different so the three actions don't look alike:
 *  - pay       solid terracotta: the one thing that needs doing (Pay balance)
 *  - payDanger solid red: the same, when the balance is overdue
 *  - primary   solid terracotta, used inside the Travel Card sheet
 *  - tonal     outlined, same as the site's outline button: the "take this with you" extras (Itinerary, Travel Card)
 *  - ghost     plain text, for low-priority rows (Need help?)
 *  - onDark    outlined, for the dark brown header (Sign out)
 */
export type ActionTone = 'pay' | 'payDanger' | 'primary' | 'tonal' | 'ghost' | 'onDark' | 'whatsapp';

const BASE =
  'inline-flex h-11 min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-button font-semibold leading-none ' +
  'outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60';

const TONE: Record<ActionTone, string> = {
  pay: 'bg-primary text-white shadow-warm hover:bg-primary-dark active:bg-primary-dark',
  payDanger: 'bg-danger-fg text-white shadow-warm hover:bg-danger-fg active:bg-danger-fg',
  primary: 'bg-primary text-white hover:bg-primary-dark active:bg-primary-dark',
  tonal: 'border-2 border-primary bg-transparent text-primary hover:bg-primary hover:text-white active:bg-primary active:text-white',
  ghost: 'bg-transparent text-dark hover:bg-background-warm active:bg-background-warm',
  whatsapp: 'bg-[#25D366] text-[#0b2e1a] hover:bg-[#1EBE5D] active:bg-[#1EBE5D]',
  onDark: 'border border-white/30 bg-transparent text-white hover:bg-white/10 active:bg-white/10',
};

/** Class string for a button or link. `grow` makes it share a row equally with its neighbours. */
export function actionClass(tone: ActionTone, opts: { grow?: boolean; full?: boolean } = {}): string {
  return `${BASE} ${TONE[tone]} ${opts.grow ? 'flex-1 basis-0' : ''} ${opts.full ? 'w-full' : ''}`.replace(/\s+/g, ' ').trim();
}
