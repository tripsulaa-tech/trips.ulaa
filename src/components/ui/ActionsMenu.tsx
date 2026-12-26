import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DotsThreeVertical as MoreVertical,
} from '@phosphor-icons/react';
import BottomSheet from './BottomSheet';
import { useIsPhone } from '../../hooks/useIsPhone';
import { useCloseOnOutsideClick } from '../../hooks/useCloseOnOutsideClick';

// One row in an ActionsMenu — pass `hidden: true` to omit the item entirely
// (e.g. "Reactivate" on a booking that isn't cancelled), or `disabled: true`
// to show it greyed out with a reason in `title`.
export interface ActionMenuItem {
  label: string;
  icon?: typeof MoreVertical;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  title?: string;
}

const MENU_WIDTH = 192; // w-48
const MENU_MARGIN = 4; // gap between button and menu, and menu and viewport edge

// Generic kebab (⋮) action menu used to consolidate a row's scattered icon
// buttons into one dropdown — e.g. AdminEnquiries' per-booking Cancel/Mark
// No Show/View Invoice/View Details/Download Receipt/WhatsApp/Call actions.
//
// The dropdown itself is rendered into a portal (document.body) with
// `position: fixed` coordinates computed from the trigger button, instead of
// being positioned `absolute` inside the button's own wrapper. Enquiry rows
// live inside cards with `overflow-hidden` (for their rounded-md corners), so
// an absolutely-positioned menu near the bottom of a card was getting
// clipped by the card's own edge — this portal approach isn't constrained
// by any ancestor's overflow, and also flips upward automatically when
// there isn't room below the button (e.g. the last row on screen).
//
// Closes on outside click / scroll / resize; each item closes the menu
// before running its own onClick.
export default function ActionsMenu({ items, disabled, label = 'Actions', variant = 'default', size = 'md', mobileSheet = true, sheetTitle }: {
  items: ActionMenuItem[]; disabled?: boolean; label?: string; variant?: 'default' | 'plain';
  /** 'lg' makes the trigger a 40px tap target (same size as IconButton) for rows with call / WhatsApp buttons. */
  size?: 'md' | 'lg';
  /** On phones the menu opens as a bottom sheet (slides up from the screen edge, like the
   *  Filters sheet) instead of a small dropdown — on by default. Tablet/desktop keep the dropdown. */
  mobileSheet?: boolean;
  sheetTitle?: string;
}) {
  const [open, setOpen] = useState(false);
  const phone = useIsPhone();
  const asSheet = mobileSheet && phone;
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const visibleItems = items.filter(i => !i.hidden);

  const updatePosition = () => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuHeight = menuRef.current?.offsetHeight ?? Math.max(visibleItems.length, 1) * 33 + 8;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight + MENU_MARGIN && rect.top > menuHeight + MENU_MARGIN;
    const left = Math.min(
      Math.max(MENU_MARGIN, rect.right - MENU_WIDTH),
      window.innerWidth - MENU_WIDTH - MENU_MARGIN
    );
    const top = openUp ? rect.top - menuHeight - MENU_MARGIN : rect.bottom + MENU_MARGIN;
    setCoords({ top, left, openUp });
  };

  // Recompute once the menu has actually rendered (so we know its real
  // height for the flip-up check), then keep it pinned to the button while
  // open — cards can scroll independently of the page on mobile.
  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, visibleItems.length]);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useCloseOnOutsideClick(open && !asSheet, [buttonRef, menuRef], () => setOpen(false));

  // Square, and exactly as tall as the button beside it (rows use 36, 44 or 48px buttons).
  const [side, setSide] = useState<number>();
  useLayoutEffect(() => {
    const prev = buttonRef.current?.previousElementSibling;
    if (!(prev instanceof HTMLButtonElement || prev instanceof HTMLAnchorElement)) return;
    const measure = () => setSide(prev.offsetHeight >= 32 ? prev.offsetHeight : undefined);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(prev);
    return () => observer.disconnect();
  }, [visibleItems.length]);

  // Nothing to show: no button at all, instead of a menu that says it is empty.
  if (visibleItems.length === 0) return null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(o => !o)}
        disabled={disabled}
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        style={side ? { width: side, height: side, minWidth: side, minHeight: side } : undefined}
        // Sized/bordered to stay clearly visible next to the "sm" Buttons
        // it sits alongside, without being wide enough to force those
        // buttons onto their own line on narrow screens — previously this
        // was a pale 28px square whose border nearly matched the card
        // background, so it read as barely there.
        className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
          (size === 'lg' ? 'w-10 h-10 min-h-[40px] ' : 'w-9 h-9 min-h-[36px] ') +
          (variant === 'plain'
            ? 'flex items-center justify-center rounded-md text-primary hover:bg-background-warm active:bg-background-warm disabled:opacity-50 transition-colors shrink-0'
            : 'flex items-center justify-center rounded-md border-2 border-primary/30 text-primary hover:bg-primary hover:text-white hover:border-primary active:bg-primary active:text-white disabled:opacity-50 transition-colors shrink-0')
        }`}
      >
        <MoreVertical size={size === 'lg' ? 20 : 15} weight={size === 'lg' ? 'bold' : undefined} aria-hidden="true" />
      </button>
      {open && !asSheet && coords && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{ position: 'fixed', top: coords.top, left: coords.left, width: MENU_WIDTH }}
          className="z-(--z-popover) bg-white rounded-lg shadow-warm-lg border border-background-warm py-1"
        >
          {/* A role can have nothing left to do on a row (e.g. a sales login on a
              booked enquiry: payments, invoices and cancellation are admin-only),
              so say so instead of showing an empty box. */}
          {visibleItems.map((item, i) => {
            const prevItem = visibleItems[i - 1];
            const showDivider = item.danger && prevItem && !prevItem.danger;
            return (
              <div key={i}>
                {showDivider && <div role="separator" className="my-1 border-t border-background-warm" />}
                <button
                  role="menuitem"
                  type="button"
                  title={item.title}
                  onClick={() => { setOpen(false); item.onClick(); }}
                  disabled={item.disabled}
                  className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] w-full flex items-center gap-2 px-3 py-2 text-xs font-button font-medium text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    item.danger ? 'text-danger-fg hover:bg-danger-bg' : 'text-dark hover:bg-background-warm/60'
                  }`}
                >
                  {item.icon && <item.icon size={13} className="shrink-0" aria-hidden="true" />}
                  {item.label}
                </button>
              </div>
            );
          })}
        </div>,
        document.body
      )}
      {asSheet && (
        <BottomSheet open={open} onClose={() => setOpen(false)} title={sheetTitle ?? label}>
          <div role="menu">
            {visibleItems.map((item, i) => {
              const prevItem = visibleItems[i - 1];
              const showDivider = item.danger && prevItem && !prevItem.danger;
              return (
                <div key={i}>
                  {showDivider && <div role="separator" className="my-1 border-t border-background-warm" />}
                  <button
                    role="menuitem"
                    type="button"
                    title={item.title}
                    onClick={() => { setOpen(false); item.onClick(); }}
                    disabled={item.disabled}
                    className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 w-full flex items-center gap-3 px-3 min-h-[44px] rounded-lg text-sm font-button font-semibold text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      item.danger ? 'text-danger-fg hover:bg-danger-bg' : 'text-dark hover:bg-background-warm/60'
                    }`}
                  >
                    {item.icon && <item.icon size={18} className={`shrink-0 ${item.danger ? '' : 'text-primary'}`} aria-hidden="true" />}
                    {item.label}
                  </button>
                </div>
              );
            })}
          </div>
        </BottomSheet>
      )}
    </>
  );
}