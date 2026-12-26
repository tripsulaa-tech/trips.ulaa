import { useRef } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { MagnifyingGlass, X } from '@phosphor-icons/react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> {
  value: string;
  onClear: () => void;
  /** Layout classes for the wrapper (width, visibility, margins). */
  className?: string;
  /** No shadow: for boxes that already sit inside a card or pop-up. */
  flat?: boolean;
  hideClear?: boolean;
  /** Extras placed over the box, such as a spinner or a results list. */
  children?: ReactNode;
}

/** The one search box for admin pages: 44px, white, warm border, same icon and clear button everywhere. */
export default function SearchInput({ value, onClear, className = '', flat = false, hideClear = false, children, ...input }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={`relative ${className}`}>
      <MagnifyingGlass size={16} className="pointer-events-none absolute left-3.5 top-[22px] -translate-y-1/2 text-dark-muted" aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        value={value}
        {...input}
        className={`block h-11 w-full rounded-lg border-2 border-background-warm bg-white pl-10 pr-11 font-body text-sm text-dark outline-none transition-colors placeholder:text-dark-muted focus:border-primary [&::-webkit-search-cancel-button]:hidden ${flat ? '' : 'shadow-card'}`}
      />
      {value && !hideClear && (
        <button
          type="button"
          onClick={() => { onClear(); ref.current?.focus(); }}
          aria-label="Clear search"
          className="absolute right-1 top-[22px] inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-dark-muted outline-none hover:text-dark focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
      {children}
    </div>
  );
}
