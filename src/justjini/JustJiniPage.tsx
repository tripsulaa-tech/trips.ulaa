import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Receipt, Calculator } from '@phosphor-icons/react';
import JustJiniLayout from './JustJiniLayout';

const AdminInvoiceGenerator = lazy(() => import('../admin/AdminInvoiceGenerator'));
const AdminCreatorRateCalculator = lazy(() => import('../admin/AdminCreatorRateCalculator'));

type JiniTab = 'invoice' | 'rate';

const TABS: { id: JiniTab; label: string; icon: typeof Receipt }[] = [
  { id: 'invoice', label: 'Invoice Generator', icon: Receipt },
  { id: 'rate', label: 'Rate Calculator', icon: Calculator },
];

function parseTab(value: string | null): JiniTab {
  return value === 'rate' ? 'rate' : 'invoice';
}

/** The Just Jini app: one page that holds the Invoice Generator and the Creator Rate
 *  Calculator as tabs. Each tab is mounted the first time it is opened and
 *  then kept mounted (just hidden), so a half-filled invoice or rate
 *  calculation is not lost when switching between them. */
export default function JustJiniPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const active = parseTab(searchParams.get('tab'));
  const [visited, setVisited] = useState<Set<JiniTab>>(() => new Set([active]));

  // Mount a tab the first time it is shown (adjusting state during render,
  // the React-recommended way to derive state from a changed value).
  if (!visited.has(active)) setVisited(new Set(visited).add(active));

  const selectTab = (tab: JiniTab) => {
    if (tab === active) return;
    setSearchParams({ tab }, { replace: true });
  };

  const onTabsKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = TABS[(TABS.findIndex(t => t.id === active) + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length].id;
    selectTab(next);
    document.getElementById(`jini-tab-${next}`)?.focus();
  };

  const fallback = <div className="py-16 text-center text-sm text-gray-500">Loading...</div>;

  return (
    <JustJiniLayout title="Just Jini" subtitle="Invoices and creator rates, all in one place">
      <div
        role="tablist"
        aria-label="Just Jini sections"
        onKeyDown={onTabsKeyDown}
        className="flex flex-wrap gap-2 mb-4"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const selected = id === active;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`jini-tab-${id}`}
              aria-selected={selected}
              aria-controls={`jini-panel-${id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(id)}
              className={`inline-flex items-center gap-2 min-h-[36px] rounded-md px-4 text-sm font-medium transition-colors ${
                selected ? 'bg-primary text-white' : 'bg-background-warm text-dark hover:bg-background-warm/70'
              }`}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id="jini-panel-invoice" aria-labelledby="jini-tab-invoice" hidden={active !== 'invoice'}>
        {visited.has('invoice') && (
          <Suspense fallback={fallback}>
            <AdminInvoiceGenerator embedded />
          </Suspense>
        )}
      </div>
      <div role="tabpanel" id="jini-panel-rate" aria-labelledby="jini-tab-rate" hidden={active !== 'rate'}>
        {visited.has('rate') && (
          <Suspense fallback={fallback}>
            <AdminCreatorRateCalculator embedded />
          </Suspense>
        )}
      </div>
    </JustJiniLayout>
  );
}
