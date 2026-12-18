import { useState } from 'react';
import type { ReactNode } from 'react';
import { CaretDown } from '@phosphor-icons/react';

// App-styled replacement for the browser's native <details>/<summary>.
export default function Disclosure({ title, children, className = '' }: { title: ReactNode; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-md bg-background-warm px-3 py-2 font-button font-semibold text-sm text-dark hover:bg-stone-200">
        {title}
        <CaretDown size={16} className={open ? 'rotate-180' : ''} />
      </button>
      {open && <div className="pt-2">{children}</div>}
    </div>
  );
}
