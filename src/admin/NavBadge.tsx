// The small count bubble used on admin navigation (sidebar rows, section headings, bottom bar).
// Hidden at 0, "99+" above 99. Always aria-hidden: the link's own label carries the count for
// screen readers (see badgeLabel), so it is not read twice.
type Tone = 'urgent' | 'good';

const TONE: Record<Tone, string> = {
  urgent: 'bg-badge-urgent text-white',
  good: 'bg-badge-good text-white',
};

export default function NavBadge({
  count,
  tone = 'urgent',
  className = '',
}: {
  count: number;
  tone?: Tone;
  className?: string;
}) {
  if (!count || count < 1) return null;
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-xs font-button font-bold leading-none tracking-normal tabular-nums ${TONE[tone]} ${className}`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

/** A plain dot for "something here needs attention" where there is no room for a number. */
export function NavDot({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`pointer-events-none block h-2.5 w-2.5 rounded-full bg-badge-urgent ring-1 ring-white ${className}`} />;
}
