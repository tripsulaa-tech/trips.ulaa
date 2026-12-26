import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { X } from '@phosphor-icons/react';
import { ICON_BUTTON_CLOSE, overlayBackdrop, overlaySheetPanel, overlayZ } from './overlayShell';

/** The app's phone bottom sheet — slides up from the screen edge over a dimmed backdrop.
 *  Same look as the Enquiries "Filters" sheet. Every action menu, filter dropdown and
 *  select on a phone opens in this, so they all behave the same way.
 *  Page scroll is locked while it is open; Escape, the backdrop and the X all close it. */
export default function BottomSheet({
  open, onClose, title, children, footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Pinned under the scrolling content (e.g. a "Done" button). */
  footer?: ReactNode;
}) {
  // Swipe down on the header / grab handle to dismiss (the content below still scrolls normally).
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;
    // Lock the root, not body: locking body here makes the sticky header drop off and the page behind jump.
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      root.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={`fixed inset-0 ${overlayZ.sheet} flex flex-col justify-end`} role="dialog" aria-modal="true" aria-label={title}>
          <motion.div
            className={`absolute inset-0 ${overlayBackdrop}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className={`relative ${overlaySheetPanel} flex flex-col max-h-[88%]`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'tween', duration: 0.22 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => { if (info.offset.y > 90 || info.velocity.y > 600) onClose(); }}
          >
            <div
              className="touch-none cursor-grab pt-2"
              onPointerDown={(e) => dragControls.start(e)}
            >
              <div className="mx-auto h-1.5 w-10 rounded-full bg-dark-muted/25" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-2 px-4 pt-2 pb-3 border-b border-background-warm touch-none" onPointerDown={(e) => dragControls.start(e)}>
              <h2 className="font-button font-bold text-dark text-base flex-1 min-w-0 truncate">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className={`${ICON_BUTTON_CLOSE} -mr-2 text-dark-muted hover:bg-background-warm`}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-2 py-2">{children}</div>
            {footer && (
              <div className="px-4 pt-3 border-t border-background-warm pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>
            )}
            {!footer && <div className="h-[env(safe-area-inset-bottom)]" aria-hidden="true" />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
