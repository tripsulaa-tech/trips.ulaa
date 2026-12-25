// The overview at the top of Just Jini's Collabs tab: every headline figure, the last
// six months, the deal mix and what still needs collecting, in one place.
import type { CreatorCollaboration } from '../../types/types-index';
import { formatPrice } from '../../utils/utils-index';
import {
  DEAL_TYPES, totalDealValue, totalReceived, balanceDue, adSpend, barterValue, barterPending,
  dealType, monthKey, monthLabel, expiryReminder, todayISO, type DealType,
} from './collabTrackerCalc';

/** Where a tapped figure or chart leads: a tracker tab, with the list filtered to match. */
export interface TrackerTarget {
  tab: 'collabs' | 'dashboard' | 'adRights';
  status?: string;
  type?: DealType;
  /** A month ('YYYY-MM') or a financial year ('FY2026'). */
  period?: string;
}

const MONTHS_SHOWN = 6;
const MIX_COLOR: Record<DealType, string> = { Paid: 'bg-primary', Barter: 'bg-gold-300', Hybrid: 'bg-info-border' };

const sumOf = (list: CreatorCollaboration[], pick: (c: CreatorCollaboration) => number) => list.reduce((s, c) => s + pick(c), 0);

/** The six 'YYYY-MM' keys ending at `end`, oldest first. */
function monthsEnding(end: string): string[] {
  const [y, m] = end.split('-').map(Number);
  return Array.from({ length: MONTHS_SHOWN }, (_, i) => {
    const d = new Date(y, m - 1 - (MONTHS_SHOWN - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

function Tile({ label, value, note, onClick }: { label: string; value: string; note?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-2xl bg-white shadow-card px-4 py-3 min-w-0 text-left hover:bg-primary-50 active:scale-[0.98] transition min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
      <span className="block text-2xs font-semibold uppercase tracking-wider text-dark-muted">{label}</span>
      <span className="mt-1 block font-display text-xl font-bold text-dark truncate">{value}</span>
      {note && <span className="block text-xs text-dark-muted truncate">{note}</span>}
    </button>
  );
}

export default function CollabDashboard({ collabs, onOpen, onGo }: {
  collabs: CreatorCollaboration[]; onOpen: (c: CreatorCollaboration) => void; onGo: (target: TrackerTarget) => void;
}) {
  const value = sumOf(collabs, totalDealValue);
  const received = sumOf(collabs, totalReceived);
  const outstanding = sumOf(collabs, balanceDue);
  const spend = sumOf(collabs, adSpend);
  const collected = value > 0 ? Math.min(100, Math.round(((value - outstanding) / value) * 100)) : 0;
  const pendingBarter = collabs.filter(barterPending).length;

  const today = todayISO();
  const reminders = collabs.filter(c => c.ad_rights === 'Yes').map(c => expiryReminder(c, today));
  const expiring = reminders.filter(r => r === 'Expiring Soon').length;
  const expired = reminders.filter(r => r === 'Expired').length;

  // The chart ends this month, or later when a deal is already booked further ahead.
  const end = collabs.reduce((latest, c) => { const k = monthKey(c); return k && k > latest ? k : latest; }, today.slice(0, 7));
  const months = monthsEnding(end).map(key => {
    const inMonth = collabs.filter(c => monthKey(c) === key);
    return { key, count: inMonth.length, total: sumOf(inMonth, totalDealValue) };
  });
  const peak = Math.max(1, ...months.map(m => m.total));
  const undated = collabs.filter(c => !c.go_live_date).length;

  const mix = DEAL_TYPES.map(t => ({ t, n: collabs.filter(c => dealType(c) === t).length }));
  const toCollect = collabs.filter(c => balanceDue(c) > 0).sort((a, b) => balanceDue(b) - balanceDue(a)).slice(0, 3);

  return (
    <div className="space-y-3 mb-4">
      <section className="jini-hero rounded-2xl p-5 sm:p-6">
        <div className="relative">
          <button type="button" onClick={() => onGo({ tab: 'dashboard' })} className="block text-left rounded-md hover:bg-white/10 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
            <span className="block text-2xs font-semibold uppercase tracking-[0.16em] text-white/75">Total deal value</span>
            <span className="mt-1 block font-display text-4xl font-bold text-white">{formatPrice(value)}</span>
            {spend > 0 && <span className="block text-sm text-white/80">{formatPrice(value - spend)} net after ads</span>}
          </button>
          <div className="mt-4 h-2 rounded-full bg-white/20 overflow-hidden" role="img" aria-label={`${collected}% collected`}>
            <div className="h-full rounded-full bg-success-border" style={{ width: `${collected}%` }} />
          </div>
          <div className="mt-2 -mx-2.5 flex justify-between gap-3 text-sm text-white">
            <button type="button" onClick={() => onGo({ tab: 'dashboard' })} className="min-h-[36px] rounded-md px-2.5 hover:bg-white/10 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
              <span className="font-bold">{formatPrice(received)}</span> <span className="text-white/75">received</span>
            </button>
            <button type="button" onClick={() => onGo({ tab: 'collabs', status: 'To collect' })} className="min-h-[36px] rounded-md px-2.5 hover:bg-white/10 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
              <span className="font-bold">{formatPrice(outstanding)}</span> <span className="text-white/75">to collect</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label="Collabs" value={String(collabs.length)} onClick={() => onGo({ tab: 'collabs' })} />
        <Tile label="Ad spend" value={formatPrice(spend)} onClick={() => onGo({ tab: 'collabs', status: 'With ad spend' })} />
        <Tile label="Barter value" value={formatPrice(sumOf(collabs, barterValue))} note={pendingBarter ? `${pendingBarter} to receive` : undefined} onClick={() => onGo({ tab: 'collabs', status: 'With barter' })} />
        <Tile label="Ad rights expiring" value={String(expiring)} note={expired ? `${expired} expired` : 'In the next 30 days'} onClick={() => onGo({ tab: 'adRights' })} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-2xl bg-white shadow-card p-4">
          <h2 className="font-display text-sm font-bold text-dark">Monthly deal value</h2>
          <div className="mt-3 grid grid-cols-6 gap-2">
            {months.map(m => (
              <button key={m.key} type="button" disabled={!m.count} onClick={() => onGo({ tab: 'collabs', period: m.key })} className="min-w-0 rounded-md text-center enabled:hover:bg-primary-50 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1" title={`${monthLabel(m.key)}: ${formatPrice(m.total)}`} aria-label={`${monthLabel(m.key)}: ${formatPrice(m.total)}`}>
                <span className="block text-2xs text-dark-muted truncate">{m.total ? formatPrice(m.total) : ''}</span>
                <span className="mt-1 h-24 flex items-end justify-center">
                  <span className={`block w-full max-w-7 rounded-t-md ${m.total ? 'bg-primary' : 'bg-background-warm'}`} style={{ height: `${Math.max(4, (m.total / peak) * 100)}%` }} />
                </span>
                <span className="mt-1 block text-2xs text-dark-muted">{monthLabel(m.key).slice(0, 3)}</span>
              </button>
            ))}
          </div>
          {undated > 0 && <p className="mt-2 text-xs text-dark-muted">{undated} without a go-live date not shown.</p>}
        </section>

        <section className="rounded-2xl bg-white shadow-card p-4">
          <h2 className="font-display text-sm font-bold text-dark">Deal mix</h2>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-background-warm">
            {mix.map(({ t, n }) => n > 0 && <button key={t} type="button" tabIndex={-1} aria-hidden="true" onClick={() => onGo({ tab: 'collabs', type: t })} className={MIX_COLOR[t]} style={{ width: `${(n / collabs.length) * 100}%` }} />)}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-dark-muted">
            {mix.map(({ t, n }) => (
              <button key={t} type="button" disabled={!n} onClick={() => onGo({ tab: 'collabs', type: t })} className="inline-flex items-center gap-1.5 enabled:hover:bg-primary-50 disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"><span className={`h-2 w-2 rounded-full ${MIX_COLOR[t]}`} />{t} {n}</button>
            ))}
          </div>
          {toCollect.length > 0 && (
            <>
              <h2 className="mt-4 font-display text-sm font-bold text-dark">Collect next</h2>
              <ul className="mt-1 divide-y divide-background-warm">
                {toCollect.map(c => (
                  <li key={c.id}>
                    <button type="button" onClick={() => onOpen(c)} className="flex w-full min-h-[44px] items-center justify-between gap-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
                      <span className="min-w-0 truncate text-dark">{c.brand_name}</span>
                      <span className="shrink-0 font-semibold text-warning-fg">{formatPrice(balanceDue(c))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
