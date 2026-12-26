import { useEffect, useRef, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { ArrowsClockwise, CaretDown, Info, SlidersHorizontal, X } from '@phosphor-icons/react';
import { useCloseOnOutsideClick } from '../hooks/useCloseOnOutsideClick';
import Modal from '../components/ui/Modal';
import BottomSheet from '../components/ui/BottomSheet';
import { useIsPhone } from '../hooks/useIsPhone';
import { deskIconBtn, segBtn, segGroup } from './salesCredit';

// Shared page frame for the salesperson pages (Daily Desk, My Earnings) and the admin Referral Payouts page:
//   header strip (caption + controls + How it works + Refresh)  ->  summary cards  ->  one white list card.
// Keeping the strip and the help popup here means every page behaves the same and can't drift apart.

const helpBtn =
  'shrink-0 inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 border-2 border-background-warm bg-white text-dark hover:border-primary/40 hover:text-primary transition-colors';

export function DeskStrip({
  caption,
  children,
  guide,
  onRefresh,
  refreshing = false,
}: {
  /** Left side of the strip: the page's tab bar or switch. */
  caption?: ReactNode;
  /** Page-specific controls (switches, filters), shown before the help and refresh buttons. */
  children?: ReactNode;
  /** A <DeskGuide> for this page. */
  guide?: ReactNode;
  onRefresh: () => void;
  refreshing?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      {caption ? <div className="min-w-0 max-w-full">{caption}</div> : <span />}
      <div className={'flex flex-wrap items-center justify-end gap-2' + (children ? ' w-full sm:w-auto' : '')}>
        {children}
        {guide}
        <button type="button" className={deskIconBtn} onClick={onRefresh} disabled={refreshing} aria-label="Refresh" title="Refresh">
          <ArrowsClockwise className={refreshing ? 'animate-spin' : ''} size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** "How it works" button + popup. Content is passed in as <GuideSection>s so every page's guide looks the same. */
export function DeskGuide({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={helpBtn} onClick={() => setOpen(true)} aria-haspopup="dialog" title={title}>
        <Info size={16} aria-hidden="true" />
        <span className="hidden sm:inline text-xs font-button font-semibold">How it works</span>
      </button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={title} size="md">
        <div className="space-y-5">{children}</div>
      </Modal>
    </>
  );
}

type IconType = ComponentType<{ size?: number; className?: string }>;

export function GuideSection({ label, children, tinted = false }: { label: string; children: ReactNode; tinted?: boolean }) {
  return (
    <section aria-label={label} className={tinted ? 'rounded-lg bg-background-warm/60 p-4' : undefined}>
      <p className="text-2xs font-button font-bold text-dark-muted uppercase tracking-wide mb-3">{label}</p>
      <ul className="space-y-4">{children}</ul>
    </section>
  );
}

export function GuideStep({ icon: Icon, title, children }: { icon: IconType; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center" aria-hidden="true">
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-button font-bold text-dark">{title}</p>
        <p className="text-sm text-dark-muted leading-relaxed">{children}</p>
      </div>
    </li>
  );
}

export function GuideNotes({ items }: { items: string[] }) {
  return (
    <ul className="text-xs text-dark-muted space-y-1 list-disc pl-5">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

/**
 * Section switcher: the everyday sections stay visible, rare ones (Team, Share links) sit under "More".
 * When a section from "More" is active, the More button shows its name and highlights.
 */
export function SegTabs({
  items,
  overflow = [],
  active,
  onSelect,
  label = 'Sections',
}: {
  items: { key: string; label: ReactNode }[];
  overflow?: { key: string; label: ReactNode }[];
  active: string;
  onSelect: (key: string) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useCloseOnOutsideClick(open, [wrap], () => setOpen(false), { escape: true });
  const inMore = overflow.find((o) => o.key === active);
  // One row that swipes sideways; keep the chosen tab in view.
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    group.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);
  return (
    <div ref={group} role="group" aria-label={label} className={segGroup + (overflow.length ? ' flex-wrap' : ' overflow-x-auto scrollbar-hide')}>
      {items.map((t) => (
        <button key={t.key} type="button" aria-pressed={active === t.key} className={segBtn(active === t.key) + ' !min-h-9'} onClick={() => onSelect(t.key)}>
          {t.label}
        </button>
      ))}
      {overflow.length > 0 && (
        <div ref={wrap} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-pressed={!!inMore}
            className={segBtn(!!inMore) + ' inline-flex items-center gap-1'}
            onClick={() => setOpen((o) => !o)}
          >
            {inMore ? inMore.label : 'More'}
            <CaretDown size={11} weight="bold" aria-hidden="true" className={open ? 'rotate-180' : ''} />
          </button>
          {open && (
            <div role="menu" className="absolute left-0 top-full mt-1 z-30 min-w-[10rem] bg-white rounded-lg shadow-warm-lg border border-background-warm py-1">
              {overflow.map((o) => (
                <button
                  key={o.key}
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onSelect(o.key);
                  }}
                  className={'w-full text-left px-3 py-1.5 text-xs font-button font-semibold hover:bg-background-warm/60 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ' + (active === o.key ? 'text-primary' : 'text-dark')}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Filters button for a table header. Opens a small popover (the controls are passed in as children) and shows a badge
 * with how many filters are applied. The filters apply as they are picked, so the popover only needs "Done".
 */
export function FiltersButton({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const phone = useIsPhone();
  // On a phone the filters open in the bottom sheet (its backdrop closes it); the outside-click
  // handler is only for the desktop popover.
  useCloseOnOutsideClick(open && !phone, [wrap], () => setOpen(false), { escape: true });
  return (
    <div ref={wrap} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border-2 text-sm font-button font-semibold transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
          count > 0 ? 'border-primary/40 bg-primary/5 text-primary' : 'border-background-warm text-dark hover:border-primary/40'
        }`}
      >
        <SlidersHorizontal size={14} aria-hidden="true" />
        Filters
        {count > 0 && (
          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-2xs bg-primary text-white">
            {count}
          </span>
        )}
      </button>
      {phone ? (
        <BottomSheet
          open={open}
          onClose={() => setOpen(false)}
          title="Filters"
          footer={
            <button type="button" onClick={() => setOpen(false)} className="w-full h-11 rounded-md bg-primary outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 text-white text-sm font-button font-bold hover:bg-primary-dark">
              Done
            </button>
          }
        >
          <div className="px-2 py-2 space-y-4">{children}</div>
        </BottomSheet>
      ) : open && (
        <div role="dialog" aria-label="Filters" className="absolute right-0 top-full mt-2 z-30 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-lg shadow-warm-lg border border-background-warm p-3 space-y-3">
          <p className="text-2xs font-button font-bold text-dark-muted uppercase tracking-wide">Filters</p>
          {children}
          <div className="flex justify-end pt-1">
            <button type="button" onClick={() => setOpen(false)} className="text-xs font-button font-semibold px-3 py-1.5 rounded-md bg-primary text-white hover:bg-primary-dark min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Removable tags for the filters that are applied, with one "Clear all" link. Renders nothing when there are none. */
export function AppliedTags({ tags, onClearAll }: { tags: { key: string; text: string; clear: () => void }[]; onClearAll: () => void }) {
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 pb-3" aria-label="Applied filters">
      {tags.map((t) => (
        <span key={t.key} className="inline-flex items-center gap-1 rounded-md bg-primary/10 text-primary text-xs font-button font-semibold pl-2 pr-1 py-1">
          {t.text}
          <button type="button" onClick={t.clear} aria-label={`Remove ${t.text}`} className="rounded-full p-0.5 hover:bg-primary/15 inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
            <X size={12} aria-hidden="true" />
          </button>
        </span>
      ))}
      <button type="button" onClick={onClearAll} className="text-xs font-button font-semibold text-dark-muted hover:text-dark underline underline-offset-2 inline-flex items-center min-h-[44px] sm:min-h-[36px] rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
        Clear all
      </button>
    </div>
  );
}
