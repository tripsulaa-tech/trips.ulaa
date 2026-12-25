import { useState, type ReactNode } from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { formatPrice } from '../../utils/utils-index';
import type { computeTripFinanceSummary } from '../../utils/tripFinance';
import type { TripFinance } from '../../types/types-index';

type Summary = ReturnType<typeof computeTripFinanceSummary>;

interface Line { id: string; name: string; amount: number; owner: 'ulaa' | 'organiser' }

// Fixed colours so a cost keeps its colour while the list changes.
const SEGMENT_COLORS = ['#257de0', '#f47230', '#00b894', '#6a4ce2'];
const OTHER_COLOR = '#b8b2a8';
const VISIBLE_LINES = 6;

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Compact body of an expanded Trip Finance row: headline numbers, a bar showing where
 *  the money went, then costs and pricing side by side. Read-only;
 *  the Trip Details modal keeps using TripFinanceBreakdown. */
export default function TripFinancePanel({ finance, summary: s, pricing }: { finance: TripFinance; summary: Summary; pricing: ReactNode }) {
  const [showAll, setShowAll] = useState(false);

  const ulaaLines: Line[] = [
    ...(s.agencyCost > 0 ? [{ id: 'agency', name: 'Agency cost', amount: s.agencyCost, owner: 'ulaa' as const }] : []),
    ...s.costItems.map(c => ({ id: c.id, name: c.name || 'Unnamed cost', amount: c.amount, owner: 'ulaa' as const })),
    ...(s.childFareCosts > 0 ? [{ id: 'child', name: `Child fare costs (${s.childFareCount})`, amount: s.childFareCosts, owner: 'ulaa' as const }] : []),
  ].filter(l => l.amount > 0).sort((a, b) => b.amount - a.amount);
  const organiserLines: Line[] = s.organiserItems
    .map(c => ({ id: c.id, name: c.name || 'Unnamed expense', amount: c.amount, owner: 'organiser' as const }))
    .filter(l => l.amount > 0).sort((a, b) => b.amount - a.amount);

  // Bar: the three biggest cost lines, everything else grouped as "Other".
  const ranked = [...ulaaLines, ...organiserLines].sort((a, b) => b.amount - a.amount);
  const top = ranked.slice(0, 3);
  const otherTotal = ranked.slice(3).reduce((sum, l) => sum + l.amount, 0);
  const segments = [
    ...top.map((l, i) => ({ name: l.name, amount: l.amount, color: SEGMENT_COLORS[i] })),
    ...(otherTotal > 0 ? [{ name: 'Other', amount: otherTotal, color: OTHER_COLOR }] : []),
  ];

  const profitTone = s.netProfit >= 0 ? 'text-success-fg' : 'text-danger-fg';
  const margin = pct(s.netProfit, s.grossRevenue);
  const tiles = [
    { label: `Revenue · ${s.travelerCount} booked`, value: formatPrice(s.grossRevenue), tone: 'text-dark' },
    { label: 'Total costs', value: formatPrice(s.totalCosts), tone: 'text-dark' },
    { label: 'Net profit', value: formatPrice(s.netProfit), tone: profitTone },
    {
      label: s.travelerCount > 0 ? `Margin · ${formatPrice(Math.round(s.profitPerPerson))} per traveller` : 'Margin',
      value: s.grossRevenue > 0 ? `${margin}%` : '–',
      tone: profitTone,
    },
  ];

  const renderLines = (lines: Line[], limit: number) =>
    lines.slice(0, limit).map(l => (
      <div key={l.id} className="flex justify-between gap-3 text-xs">
        <span className="text-dark-muted truncate">{l.name}</span>
        <span className="text-dark tabular-nums">{formatPrice(l.amount)}</span>
      </div>
    ));

  // "Show all" opens every line; closed, only the biggest few show so the panel stays short.
  const ulaaLimit = showAll ? ulaaLines.length : VISIBLE_LINES;
  const organiserLimit = showAll ? organiserLines.length : Math.max(0, VISIBLE_LINES - Math.min(ulaaLines.length, VISIBLE_LINES));
  const hidden = Math.max(0, ulaaLines.length - ulaaLimit) + Math.max(0, organiserLines.length - organiserLimit);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {tiles.map(t => (
          <div key={t.label} className="bg-background rounded-md px-3 py-2 min-w-0">
            <p className="text-xs text-dark-muted truncate">{t.label}</p>
            <p className={`font-display text-lg font-bold leading-tight tabular-nums ${t.tone}`}>{t.value}</p>
          </div>
        ))}
      </div>

      {s.retainedRevenue > 0 && (
        <p className="text-xs text-dark-muted">Revenue includes {formatPrice(s.retainedRevenue)} kept from cancelled or no-show bookings.</p>
      )}

      {s.totalCosts > 0 && (
        <div>
          <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-md" role="img"
            aria-label={`Where the money went: ${segments.map(g => `${g.name} ${pct(g.amount, s.totalCosts)}%`).join(', ')}`}>
            {segments.map(g => (
              <span key={g.name} style={{ width: `${(g.amount / s.totalCosts) * 100}%`, background: g.color }} />
            ))}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-dark-muted">
            {segments.map(g => (
              <span key={g.name} className="inline-flex items-center gap-1">
                <i className="inline-block h-2 w-2 rounded-md" style={{ background: g.color }} aria-hidden="true" />
                {g.name} {pct(g.amount, s.totalCosts)}% · {formatPrice(g.amount)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        <section className="bg-background rounded-md p-3 space-y-1">
          <h3 className="text-xs font-medium text-dark-muted mb-1">Costs</h3>
          <div className="flex justify-between text-sm"><span className="text-dark">Ulaa's costs</span><span className="text-dark font-semibold tabular-nums">{formatPrice(s.ulaaCosts)}</span></div>
          {renderLines(ulaaLines, ulaaLimit)}
          {s.organiserCosts > 0 && (
            <div className="flex justify-between text-sm pt-1"><span className="text-dark">Organiser{finance.organiser_name ? ` · ${finance.organiser_name}` : ''}</span><span className="text-dark font-semibold tabular-nums">{formatPrice(s.organiserCosts)}</span></div>
          )}
          {renderLines(organiserLines, organiserLimit)}
          {(ulaaLines.length + organiserLines.length > VISIBLE_LINES) && (
            <button type="button" onClick={() => setShowAll(v => !v)} aria-expanded={showAll}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline pt-0.5 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
              {showAll ? 'Show fewer' : `Show ${hidden} more`}
              <CaretDown size={12} className={showAll ? 'rotate-180' : ''} aria-hidden="true" />
            </button>
          )}
          {(finance.agency_name || finance.notes) && (
            <div className="text-xs text-dark-muted space-y-0.5 pt-1">
              {finance.agency_name && <p>Agency: {finance.agency_name}</p>}
              {finance.notes && <p className="whitespace-pre-wrap">{finance.notes}</p>}
            </div>
          )}
        </section>

        <section className="bg-background rounded-md p-3 space-y-1 text-sm">
          <h3 className="text-xs font-medium text-dark-muted mb-1">Pricing</h3>
          {pricing}
        </section>
      </div>
    </div>
  );
}
