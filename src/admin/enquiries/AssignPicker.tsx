import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CaretDown, Check, UserPlus, X } from '@phosphor-icons/react';
import { useCloseOnOutsideClick } from '../../hooks/useCloseOnOutsideClick';
import type { TeamMember } from './ownership';

const MENU_WIDTH = 190;
const GAP = 4;

interface Props {
  handler: string | null;
  team: TeamMember[];
  onAssign: (userId: string | null) => void;
}

// Compact "assign to" chip for admins: same size as the other row chips, with a
// small custom menu (portal, so table/card overflow never clips it).
export default function AssignPicker({ handler, team, onAssign }: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const current = team.find(t => t.name === handler)?.user_id ?? null;

  useCloseOnOutsideClick(open, [btnRef, menuRef], () => setOpen(false), { escape: true });

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const h = menuRef.current?.offsetHeight ?? 160;
      const up = window.innerHeight - r.bottom < h + GAP && r.top > h + GAP;
      setPos({
        top: up ? r.top - h - GAP : r.bottom + GAP,
        left: Math.min(Math.max(GAP, r.left), window.innerWidth - MENU_WIDTH - GAP),
      });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => { window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [open]);

  const pick = (ev: React.MouseEvent, id: string | null) => {
    ev.stopPropagation();
    setOpen(false);
    if (id !== current) onAssign(id);
  };

  const base = 'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-2xs font-button font-semibold whitespace-nowrap max-w-[8.5rem] transition-colors ';
  const tone = handler
    ? 'bg-background-warm text-dark hover:bg-primary/10'
    : 'border-2 border-primary text-primary hover:bg-primary hover:text-white';

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title={handler ? 'Change who handles this enquiry' : 'Assign to a salesperson'}
        onClick={ev => { ev.stopPropagation(); setOpen(o => !o); }}
        className={base + tone}
      >
        {!handler && <UserPlus size={11} weight="bold" aria-hidden="true" />}
        <span className="truncate">{handler ? handler : 'Assign'}</span>
        <CaretDown size={9} weight="bold" aria-hidden="true" className="shrink-0 opacity-70" />
      </button>
      {open && pos && createPortal(
        <div
          ref={menuRef}
          role="menu"
          onClick={ev => ev.stopPropagation()}
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: MENU_WIDTH }}
          className="z-50 bg-white rounded-lg shadow-lg border border-background-warm py-1 max-h-64 overflow-y-auto"
        >
          <p className="px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-dark-muted/80">Assign to</p>
          {team.length === 0 && <p className="px-3 py-2 text-xs text-dark-muted">No active salespeople</p>}
          {team.map(t => (
            <button
              key={t.user_id}
              role="menuitem"
              type="button"
              onClick={ev => pick(ev, t.user_id)}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-button font-medium text-left text-dark hover:bg-background-warm/60 transition-colors"
            >
              <span className="w-5 h-5 shrink-0 rounded-full bg-primary/10 text-primary text-[10px] font-bold flex items-center justify-center" aria-hidden="true">
                {t.name.charAt(0).toUpperCase()}
              </span>
              <span className="truncate flex-1">{t.name}</span>
              {t.user_id === current && <Check size={12} weight="bold" className="text-primary shrink-0" aria-hidden="true" />}
            </button>
          ))}
          {handler && (
            <>
              <div role="separator" className="my-1 border-t border-background-warm" />
              <button
                role="menuitem"
                type="button"
                onClick={ev => pick(ev, null)}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-button font-medium text-left text-danger-fg hover:bg-danger-bg transition-colors"
              >
                <X size={12} className="shrink-0" aria-hidden="true" /> Unassign
              </button>
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
