import type { ReactNode, RefObject } from 'react';
import { X } from '@phosphor-icons/react';

interface PickerTriggerProps {
  id?: string;
  disabled?: boolean;
  isOpen: boolean;
  onToggle: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  /** Formatted value shown when `hasValue` is true (ignored otherwise). */
  displayValue: string;
  hasValue: boolean;
  placeholder: string;
  onClear: () => void;
  clearLabel: string;
  /** Trailing icon — e.g. a Calendar or Clock glyph. */
  icon: ReactNode;
  sizeClasses: string;
  className: string;
}

/**
 * The clickable trigger shell shared by DatePicker and TimePicker: the
 * formatted-value/placeholder button, an optional clear button, and a
 * trailing icon, all wrapped in the bordered pill that opens each
 * picker's popover. Previously copy-pasted identically (same classNames)
 * between the two components; only the icon and clear-button label differ.
 */
export function PickerTrigger({
  id,
  disabled = false,
  isOpen,
  onToggle,
  triggerRef,
  displayValue,
  hasValue,
  placeholder,
  onClear,
  clearLabel,
  icon,
  sizeClasses,
  className,
}: PickerTriggerProps) {
  return (
    <span
      onClick={() => !disabled && onToggle()}
      className={`relative w-full flex items-center gap-2 max-sm:gap-1 max-sm:!px-2.5 rounded-md border-2 bg-white font-medium text-dark cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2 ${isOpen ? 'border-primary' : 'border-background-warm hover:border-primary/50'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${sizeClasses} ${className}`}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={(e) => { e.stopPropagation(); onToggle(); }}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] flex-1 min-w-0 text-left whitespace-nowrap overflow-hidden text-ellipsis outline-none disabled:cursor-not-allowed ${hasValue ? '' : 'text-dark-muted'}`}
      >
        {hasValue ? displayValue : placeholder}
      </button>
      <span className="flex items-center gap-1 shrink-0">
        {hasValue && !disabled && (
          <button
            type="button"
            aria-label={clearLabel}
            onClick={(e) => { e.stopPropagation(); onClear(); }}
            className="inline-flex items-center justify-center relative min-h-[44px] sm:min-h-[36px] min-w-6 sm:min-w-[36px] max-sm:after:absolute max-sm:after:inset-y-0 max-sm:after:-inset-x-2 rounded-full p-0.5 text-dark-muted hover:text-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
        {icon}
      </span>
    </span>
  );
}
