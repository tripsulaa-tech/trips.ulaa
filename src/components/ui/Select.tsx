import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  CaretDown as ChevronDown,
  Check,
} from '@phosphor-icons/react';
import { useCloseOnOutsideClick } from '../../hooks/useCloseOnOutsideClick';
import { useDropdownPosition } from '../../hooks/useDropdownPosition';
import { useIsPhone } from '../../hooks/useIsPhone';
import BottomSheet from './BottomSheet';

interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string | number = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  size?: 'sm' | 'md';
  className?: string;
  disabled?: boolean;
  inputId?: string;
  // 'default' is the boxy bordered look used in forms throughout the
  // admin. 'pill' matches the rounded-full, shadow-card chip styling used
  // in filter bars (e.g. Reports' period toggle and Export button) — for
  // a Select that sits alongside those chips instead of inside a form.
  // 'toolbar' is the 40px white box used next to icon buttons in a toolbar
  // (e.g. the traveller picker on Enquiry Details).
  variant?: 'default' | 'pill' | 'toolbar';
  /** Heading of the phone bottom sheet (defaults to the placeholder). */
  title?: string;
}

export default function Select<T extends string | number = string>({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  size = 'md',
  className = '',
  disabled = false,
  inputId,
  variant = 'default',
  title,
}: SelectProps<T>) {
  const phone = useIsPhone();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const coords = useDropdownPosition(triggerRef, isOpen && !phone, 240);

  const selected = options.find(o => o.value === value);

  const sizeClasses = variant === 'toolbar'
    ? 'px-3 h-10 text-sm'
    : size === 'sm'
    ? 'px-3 py-1.5 text-xs'
    : 'px-3 py-2 text-sm';

  const variantClasses = variant === 'toolbar'
    ? `rounded-lg border-2 bg-white font-button font-medium ${isOpen ? 'border-primary/50' : 'border-background-warm hover:border-primary/30'}`
    : variant === 'pill'
    ? `rounded-full border-2 bg-white shadow-card font-button font-semibold ${isOpen ? 'border-primary/40' : 'border-transparent hover:shadow-card-hover'}`
    : `rounded-md border-2 border-background-warm bg-background font-body ${isOpen ? 'border-primary' : 'hover:border-primary/50'}`;

  useCloseOnOutsideClick(isOpen && !phone, [triggerRef, listRef], () => setIsOpen(false), { escape: true });

  return (
    <>
      <button
        ref={triggerRef}
        id={inputId}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(o => !o)}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`min-h-[44px] sm:min-h-[36px] w-full flex items-center justify-between gap-2 text-dark text-left outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses} ${sizeClasses} ${className}`}
      >
        <span className={`flex-1 min-w-0 truncate ${selected ? '' : 'text-dark-muted'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-dark-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {isOpen && phone && (
        <BottomSheet open onClose={() => setIsOpen(false)} title={title ?? placeholder.replace(/[….]+$/, '')}>
          <ul role="listbox">
            {options.map(opt => (
              <li key={String(opt.value)} role="option" aria-selected={opt.value === value}>
                <button
                  type="button"
                  onClick={() => { onChange(opt.value); setIsOpen(false); }}
                  className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 w-full flex items-center justify-between gap-3 px-3 min-h-[48px] rounded-lg text-sm text-left font-body transition-colors hover:bg-background-warm/60 ${opt.value === value ? 'bg-primary/10 text-primary font-semibold' : 'text-dark'}`}
                >
                  <span className="min-w-0 flex-1 break-words">{opt.label}</span>
                  {opt.value === value && <Check size={16} className="shrink-0" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </BottomSheet>
      )}

      {isOpen && !phone && createPortal(
        <ul
          ref={listRef}
          role="listbox"
          style={{
            position: 'fixed',
            top: coords.openUp ? undefined : coords.top + 4,
            bottom: coords.openUp ? window.innerHeight - coords.top + 4 : undefined,
            left: coords.left,
            width: coords.width,
            maxHeight: 240,
          }}
          className="z-(--z-popover) overflow-auto app-scroll rounded-lg border-2 border-background-warm bg-white shadow-warm-lg py-1"
        >
          {options.map(opt => (
            <li key={String(opt.value)} role="option" aria-selected={opt.value === value}>
              <button
                type="button"
                onClick={() => { onChange(opt.value); setIsOpen(false); }}
                className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-left font-body transition-colors hover:bg-background-warm ${opt.value === value ? 'text-primary font-semibold' : 'text-dark'}`}
              >
                {opt.label}
                {opt.value === value && <Check size={14} className="shrink-0" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>,
        document.body
      )}
    </>
  );
}
