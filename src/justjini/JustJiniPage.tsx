import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Receipt, Calculator } from '@phosphor-icons/react';
import JustJiniLayout, { type JiniTabDef } from './JustJiniLayout';

const AdminInvoiceGenerator = lazy(() => import('../admin/AdminInvoiceGenerator'));
const AdminCreatorRateCalculator = lazy(() => import('../admin/AdminCreatorRateCalculator'));

type JiniTab = 'invoice' | 'rate';

const TABS: (JiniTabDef & { id: JiniTab })[] = [
  {
    id: 'invoice',
    label: 'Invoices',
    icon: Receipt,
    heading: 'Invoice Generator',
    blurb: 'Fill in the details and download a clean, printable invoice in a few taps.',
  },
  {
    id: 'rate',
    label: 'Rates',
    icon: Calculator,
    heading: 'Creator Rate Calculator',
    blurb: 'Work out a fair commercial rate from followers, average views and niche.',
  },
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

  const selectTab = (tab: string) => {
    if (tab === active) return;
    setSearchParams({ tab }, { replace: true });
  };

  const fallback = <div className="py-16 text-center text-sm text-dark-muted">Loading...</div>;

  return (
    <JustJiniLayout tabs={TABS} active={active} onSelect={selectTab}>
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
