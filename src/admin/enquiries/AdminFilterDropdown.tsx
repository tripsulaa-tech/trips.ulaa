import BottomSheet from '../../components/ui/BottomSheet';
import { useIsPhone } from '../../hooks/useIsPhone';

// Shared dropdown menu used by every filter box in the filter bar — a
// vertical list of options with counts, the selected one highlighted.
// Kept generic so the same component serves Lead Status, Booking Journey,
// Payment, Booking, Group/Solo, Food, and Source without repeating markup.
export default function FilterDropdown<T extends string>({
  options,
  value,
  onSelect,
  align = 'left',
  onClose,
  title = 'Filter',
}: {
  options: { key: T; label: string; count: number; section?: string }[];
  value: T;
  onSelect: (key: T) => void;
  align?: 'left' | 'right';
  /** Closes the list (used by the phone bottom sheet's backdrop / X). */
  onClose?: () => void;
  /** Heading of the phone bottom sheet. */
  title?: string;
}) {
  const phone = useIsPhone();
  if (phone) {
    // Phones: the options open in the same bottom sheet as every other menu.
    return (
      <BottomSheet open onClose={onClose ?? (() => undefined)} title={title}>
        <div role="listbox">
          {options.map((opt, i) => {
            const showSectionHeader = !!opt.section && opt.section !== options[i - 1]?.section;
            return (
              <div key={opt.key}>
                {showSectionHeader && (
                  <div className="px-3 pt-3 pb-1 text-2xs font-button font-bold text-dark-muted uppercase tracking-wide">{opt.section}</div>
                )}
                <button
                  type="button"
                  onClick={() => onSelect(opt.key)}
                  role="option"
                  aria-selected={value === opt.key}
                  className={`w-full flex items-center justify-between gap-3 px-3 min-h-[48px] rounded-md text-sm font-button text-left transition-colors ${
                    value === opt.key ? 'bg-primary/10 text-primary font-semibold' : 'text-dark hover:bg-background-warm/60'
                  } outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                >
                  <span className="min-w-0 flex-1 break-words">{opt.label}</span>
                  <span className="text-dark-muted shrink-0 tabular-nums">{opt.count}</span>
                </button>
              </div>
            );
          })}
        </div>
      </BottomSheet>
    );
  }
  return (
    <div
      role="listbox"
      className={`absolute top-full ${align === 'right' ? 'right-0' : 'left-0'} mt-2 w-full sm:w-52 bg-white rounded-md shadow-warm-lg border border-background-warm py-1.5 z-30 max-h-72 overflow-y-auto`}
    >
      {options.map((opt, i) => {
        // A section header renders once, right before the first option
        // that belongs to it — e.g. every completed trip gets grouped
        // under one "Completed" label instead of each repeating it.
        const showSectionHeader = !!opt.section && opt.section !== options[i - 1]?.section;
        return (
          <div key={opt.key}>
            {showSectionHeader && (
              <div className="px-3 pt-2.5 pb-1 text-2xs font-button font-bold text-dark-muted/75 uppercase tracking-wide">
                {opt.section}
              </div>
            )}
            <button
              onClick={() => onSelect(opt.key)}
              role="option"
              aria-selected={value === opt.key}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-button text-left transition-colors ${
                value === opt.key ? 'bg-primary/10 text-primary font-semibold' : 'text-dark-muted hover:bg-background-warm'
              } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
            >
              <span className="truncate">{opt.label}</span>
              <span className="opacity-60 shrink-0">{opt.count}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
