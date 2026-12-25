// The Income sub-tab of Just Jini's Collabs tab: one financial year (April to March) at a glance,
// as headline tiles, a month-by-month chart and a short list of the months that have deals.
import { formatPrice } from '../../utils/utils-index';
import { monthLabel } from './collabTrackerCalc';

export interface IncomeTotals {
  count: number; fees: number; ads: number; total: number; received: number;
  outstanding: number; barter: number; spend: number; net: number;
}
export type IncomeRow = IncomeTotals & { key: string };

function Tile({ label, value, warn, onClick }: { label: string; value: string; warn?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-2xl bg-background-warm/60 px-4 py-3 min-w-0 text-left hover:bg-primary-50 active:scale-[0.98] transition min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
      <span className="block text-2xs font-semibold uppercase tracking-wider text-dark-muted">{label}</span>
      <span className={`mt-1 block font-display text-xl font-bold truncate ${warn ? 'text-warning-fg' : 'text-dark'}`}>{value}</span>
    </button>
  );
}

/** Received (solid) and still to collect (amber), as shares of `scale`. */
function SplitBar({ total, outstanding, scale }: { total: number; outstanding: number; scale: number }) {
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-background-warm" aria-hidden="true">
      <div className="bg-primary" style={{ width: `${((total - outstanding) / scale) * 100}%` }} />
      <div className="bg-gold-400" style={{ width: `${(outstanding / scale) * 100}%` }} />
    </div>
  );
}

export default function CollabIncome({ rows, totals, year, onGo }: {
  rows: IncomeRow[]; totals: IncomeTotals; year: number;
  /** Opens the collaborations list for a month or the whole year, optionally only unpaid ones. */
  onGo: (period: string, status?: string) => void;
}) {
  const peak = Math.max(1, ...rows.map(r => r.total));
  const active = rows.filter(r => r.count > 0);
  const best = active.reduce<IncomeRow | null>((top, r) => (r.total > (top?.total ?? 0) ? r : top), null);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label="Deal value" value={formatPrice(totals.total)} onClick={() => onGo(`FY${year}`)} />
        <Tile label="Received" value={formatPrice(totals.received)} onClick={() => onGo(`FY${year}`)} />
        <Tile label="To collect" value={formatPrice(totals.outstanding)} warn={totals.outstanding > 0} onClick={() => onGo(`FY${year}`, 'To collect')} />
        <Tile label="Net after ads" value={formatPrice(totals.net)} onClick={() => onGo(`FY${year}`)} />
      </div>

      {totals.count === 0 ? (
        <p className="text-center text-sm text-dark-muted py-6">No collaborations in this financial year.</p>
      ) : (
        <>
          <section className="rounded-2xl border border-background-warm p-3 sm:p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 className="font-display text-sm font-bold text-dark">Month by month</h2>
              {best && <p className="text-xs text-dark-muted">Best: {monthLabel(best.key)}, {formatPrice(best.total)}</p>}
            </div>
            <div className="mt-3 grid grid-cols-12 gap-1 sm:gap-2">
              {rows.map(r => {
                const label = `${monthLabel(r.key)}: ${formatPrice(r.total)}, ${formatPrice(r.outstanding)} to collect`;
                return (
                  <button key={r.key} type="button" disabled={!r.count} onClick={() => onGo(r.key)} className="min-w-0 rounded-md text-center enabled:hover:bg-primary-50 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1" title={label} aria-label={label}>
                    <div className="h-28 flex items-end justify-center">
                      {r.total > 0 ? (
                        <div className="w-full max-w-7 flex flex-col overflow-hidden rounded-t-md" style={{ height: `${Math.max(4, (r.total / peak) * 100)}%` }}>
                          <div className="bg-gold-400" style={{ height: `${(r.outstanding / r.total) * 100}%` }} />
                          <div className="flex-1 bg-primary" />
                        </div>
                      ) : (
                        <div className="w-full max-w-7 h-1 bg-background-warm" />
                      )}
                    </div>
                    <p className="mt-1 text-2xs text-dark-muted">
                      <span className="sm:hidden">{monthLabel(r.key).slice(0, 1)}</span>
                      <span className="hidden sm:inline">{monthLabel(r.key).slice(0, 3)}</span>
                    </p>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex gap-4 text-xs text-dark-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" />Received</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gold-400" />To collect</span>
            </div>
          </section>

          <ul className="rounded-2xl border border-background-warm divide-y divide-background-warm">
            {active.map(r => {
              const extras = [
                r.fees > 0 && `Fees ${formatPrice(r.fees)}`,
                r.ads > 0 && `Ad rights ${formatPrice(r.ads)}`,
                r.spend > 0 && `Ad spend ${formatPrice(r.spend)}`,
                r.barter > 0 && `Barter ${formatPrice(r.barter)}`,
              ].filter(Boolean).join(' · ');
              return (
                <li key={r.key}>
                  <button type="button" onClick={() => onGo(r.key)} className="block w-full p-3 sm:px-4 text-left hover:bg-primary-50 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-medium text-dark">
                      {monthLabel(r.key)}
                      <span className="ml-2 text-xs font-normal text-dark-muted">{r.count} {r.count === 1 ? 'collab' : 'collabs'}</span>
                    </p>
                    <p className="shrink-0 text-sm font-bold text-dark">{formatPrice(r.total)}</p>
                  </div>
                  <div className="mt-1.5"><SplitBar total={r.total} outstanding={r.outstanding} scale={peak} /></div>
                  <p className={`mt-1 text-xs ${r.outstanding > 0 ? 'text-warning-fg' : 'text-dark-muted'}`}>
                    {r.outstanding > 0 ? `${formatPrice(r.outstanding)} to collect` : r.total > 0 ? 'Fully received' : 'No cash in this month'}
                  </p>
                  {extras && <p className="text-xs text-dark-muted">{extras}</p>}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {totals.barter > 0 && <p className="text-xs text-dark-muted">Barter worth {formatPrice(totals.barter)} is tracked separately and not counted as cash.</p>}
    </div>
  );
}
