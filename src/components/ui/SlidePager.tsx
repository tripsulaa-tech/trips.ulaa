interface SlidePagerProps {
  count: number;
  index: number;
  /** Makes the dots tappable. Without it they are a position indicator only. */
  onSelect?: (i: number) => void;
  activeClass?: string;
  idleClass?: string;
  textClass?: string;
}

const MAX_DOTS = 7;

// Dots plus a "1 of 6" counter, shared by every swipeable row so they all look the same.
export default function SlidePager({
  count,
  index,
  onSelect,
  activeClass = 'bg-primary',
  idleClass = 'bg-primary/25',
  textClass = 'text-dark-muted',
}: SlidePagerProps) {
  if (count < 2) return null;
  // Long galleries show a window of dots around the current one, so the row always fits a phone.
  const first = Math.max(0, Math.min(index - Math.floor(MAX_DOTS / 2), count - MAX_DOTS));
  const dots = Array.from({ length: Math.min(count, MAX_DOTS) }, (_, n) => first + n);
  const dotClass = (i: number) => `block h-2 rounded-full transition-all ${i === index ? `w-5 ${activeClass}` : `w-2 ${idleClass}`}`;

  return (
    <div className="flex items-center justify-center gap-3">
      <div className="flex gap-1.5" aria-hidden={onSelect ? undefined : true}>
        {dots.map(i => onSelect ? (
          <button key={i} type="button" onClick={() => onSelect(i)} aria-label={`Go to ${i + 1} of ${count}`} aria-current={i === index ? 'true' : undefined} className={`relative outline-none after:absolute after:-inset-x-[3px] after:-inset-y-4 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${dotClass(i)}`} />
        ) : (
          <span key={i} className={dotClass(i)} />
        ))}
      </div>
      <span className={`text-xs font-semibold tabular-nums ${textClass}`}>{index + 1} of {count}</span>
    </div>
  );
}
