import { useState } from 'react';
import type { ReactNode } from 'react';
import { CaretDown } from '@phosphor-icons/react';

// App-styled replacement for the browser's native <details>/<summary>.
export default function Disclosure({ title, children, className = '' }: { title: ReactNode; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)}
        className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] flex w-full items-center justify-between gap-2 rounded-md bg-background-warm px-3 py-2 font-button font-semibold text-sm text-dark hover:bg-primary/10">
        {title}
        <CaretDown size={16} className={open ? 'rotate-180' : ''} />
      </button>
      {open && <div className="pt-2">{children}</div>}
    </div>
  );
}
