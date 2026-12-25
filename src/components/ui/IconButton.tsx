import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: icon-only buttons need an accessible name. */
  'aria-label': string;
  /** Highlights the button (e.g. a filter that is currently applied). */
  active?: boolean;
}

// Square 40px icon button in the same white, bordered box style as the
// filter bar controls (Select 'toolbar' variant, DeskField, trip picker).
const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { active = false, className = '', type = 'button', children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] relative inline-flex items-center justify-center h-10 w-10 shrink-0 rounded-full border-2 transition-colors ` +
        `focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 outline-none ` +
        `disabled:opacity-40 disabled:cursor-not-allowed ` +
        (active
          ? 'border-primary/40 bg-primary/5 text-primary '
          : 'border-background-warm bg-white text-dark hover:text-primary hover:border-primary/30 disabled:hover:text-dark disabled:hover:border-background-warm ') +
        className}
      {...props}
    >
      {children}
    </button>
  );
});

export default IconButton;
