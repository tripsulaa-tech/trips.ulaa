// The overview at the top of Just Jini's Collabs tab: every headline figure, the last
// six months, the deal mix and what still needs collecting, in one place.
import type { CreatorCollaboration } from '../../types/types-index';
import { formatPrice } from '../../utils/utils-index';
import {
  DEAL_TYPES, totalDealValue, totalReceived, balanceDue, adSpend, barterValue, barterPending,
  dealType, monthKey, monthLabel, expiryReminder, todayISO, type DealType,
} from './collabTrackerCalc';

const MONTHS_SHOWN = 6;
const MIX_COLOR: Record<DealType, string> = { Paid: 'bg-primary', Barter: 'bg-violet-400', Hybrid: 'bg-sky-400' };

const sumOf = (list: CreatorCollaboration[], pick: (c: CreatorCollaboration) => number) => list.reduce((s, c) => s + pick(c), 0);

/** The six 'YYYY-MM' keys ending at `end`, oldest first. */
function monthsEnding(end: string): string[] {
  const [y, m] = end.split('-').map(Number);
  return Array.from({ length: MONTHS_SHOWN }, (_, i) => {
    const d = new Date(y, m - 1 - (MONTHS_SHOWN - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-white shadow-card px-4 py-3 min-w-0">
      <p className="text-2xs font-semibold uppercase tracking-wider text-dark-muted">{label}</p>
      <p className="mt-1 font-display text-xl font-bold text-dark truncate">{value}</p>
      {note && <p className="text-xs text-dark-muted truncate">{note}</p>}
    </div>
  );
}

export default function CollabDashboard({ collabs, onOpen }: { collabs: CreatorCollaboration[]; onOpen: (c: CreatorCollaboration) => void }) {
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
  const months = monthsEnding(end).map(key => ({ key, total: sumOf(collabs.filter(c => monthKey(c) === key), totalDealValue) }));
  const peak = Math.max(1, ...months.map(m => m.total));
  const undated = collabs.filter(c => !c.go_live_date).length;

  const mix = DEAL_TYPES.map(t => ({ t, n: collabs.filter(c => dealType(c) === t).length }));
  const toCollect = collabs.filter(c => balanceDue(c) > 0).sort((a, b) => balanceDue(b) - balanceDue(a)).slice(0, 3);

  return (
    <div className="space-y-3 mb-4">
      <section className="jini-hero rounded-3xl p-5 sm:p-6">
        <div className="relative">
          <p className="text-2xs font-semibold uppercase tracking-[0.16em] text-white/75">Total deal value</p>
          <p className="mt-1 font-display text-4xl font-bold text-white">{formatPrice(value)}</p>
          {spend > 0 && <p className="text-sm text-white/80">{formatPrice(value - spend)} net after ads</p>}
          <div className="mt-4 h-2 rounded-full bg-white/20 overflow-hidden" role="img" aria-label={`${collected}% collected`}>
            <div className="h-full rounded-full bg-emerald-300" style={{ width: `${collected}%` }} />
          </div>
          <div className="mt-2 flex justify-between gap-3 text-sm text-white">
            <p><span className="font-bold">{formatPrice(received)}</span> <span className="text-white/75">received</span></p>
            <p><span className="font-bold">{formatPrice(outstanding)}</span> <span className="text-white/75">to collect</span></p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label="Collabs" value={String(collabs.length)} />
        <Tile label="Ad spend" value={formatPrice(spend)} />
        <Tile label="Barter value" value={formatPrice(sumOf(collabs, barterValue))} note={pendingBarter ? `${pendingBarter} to receive` : undefined} />
        <Tile label="Ad rights expiring" value={String(expiring)} note={expired ? `${expired} expired` : 'In the next 30 days'} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-2xl bg-white shadow-card p-4">
          <h2 className="font-display text-sm font-bold text-dark">Monthly deal value</h2>
          <div className="mt-3 grid grid-cols-6 gap-2">
            {months.map(m => (
              <div key={m.key} className="min-w-0 text-center" title={`${monthLabel(m.key)}: ${formatPrice(m.total)}`}>
                <p className="text-2xs text-dark-muted truncate">{m.total ? formatPrice(m.total) : ''}</p>
                <div className="mt-1 h-24 flex items-end justify-center">
                  <div className={`w-full max-w-7 rounded-t-md ${m.total ? 'bg-primary' : 'bg-background-warm'}`} style={{ height: `${Math.max(4, (m.total / peak) * 100)}%` }} />
                </div>
                <p className="mt-1 text-2xs text-dark-muted">{monthLabel(m.key).slice(0, 3)}</p>
              </div>
            ))}
          </div>
          {undated > 0 && <p className="mt-2 text-xs text-dark-muted">{undated} without a go-live date not shown.</p>}
        </section>

        <section className="rounded-2xl bg-white shadow-card p-4">
          <h2 className="font-display text-sm font-bold text-dark">Deal mix</h2>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-background-warm">
            {mix.map(({ t, n }) => n > 0 && <div key={t} className={MIX_COLOR[t]} style={{ width: `${(n / collabs.length) * 100}%` }} />)}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-dark-muted">
            {mix.map(({ t, n }) => (
              <span key={t} className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${MIX_COLOR[t]}`} />{t} {n}</span>
            ))}
          </div>
          {toCollect.length > 0 && (
            <>
              <h2 className="mt-4 font-display text-sm font-bold text-dark">Collect next</h2>
              <ul className="mt-1 divide-y divide-background-warm">
                {toCollect.map(c => (
                  <li key={c.id}>
                    <button type="button" onClick={() => onOpen(c)} className="flex w-full min-h-[44px] items-center justify-between gap-3 text-left text-sm">
                      <span className="min-w-0 truncate text-dark">{c.brand_name}</span>
                      <span className="shrink-0 font-semibold text-amber-800">{formatPrice(balanceDue(c))}</span>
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
