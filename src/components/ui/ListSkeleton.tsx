/** Grey placeholder rows shown while a list or panel loads, instead of a "Loading…" line. */
export default function ListSkeleton({ rows = 4, className = '' }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={`space-y-3 py-2 ${className}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className="h-14 rounded-md bg-background-warm motion-safe:animate-pulse" />
      ))}
    </div>
  );
}
