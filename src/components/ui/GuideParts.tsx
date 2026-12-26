import type { ComponentType, ReactNode } from 'react';

// The pieces of a "How it works" popup, shared by the sales desk guides and My Account.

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
