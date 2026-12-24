import { lazy, Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Receipt, Calculator, Briefcase } from '@phosphor-icons/react';
import JustJiniLayout, { JiniLoader, type JiniTabDef } from './JustJiniLayout';

const AdminInvoiceGenerator = lazy(() => import('../admin/AdminInvoiceGenerator'));
const AdminCreatorRateCalculator = lazy(() => import('../admin/AdminCreatorRateCalculator'));
const CollabTracker = lazy(() => import('../admin/creatorRate/CollabTracker'));

type JiniTab = 'invoice' | 'rate' | 'collabs';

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
  {
    id: 'collabs',
    label: 'Collabs',
    icon: Briefcase,
    heading: 'Collaboration & Income Tracker',
    blurb: 'Track paid and barter brand deals, ad rights, payments and your monthly income.',
  },
];

function parseTab(value: string | null): JiniTab {
  return value === 'rate' || value === 'collabs' ? value : 'invoice';
}

const LAST_TAB_KEY = 'jini:lastTab';

function readLastTab(): string | null {
  try { return localStorage.getItem(LAST_TAB_KEY); } catch { return null; }
}

/** The Just Jini app: one page that holds the Invoice Generator, the Creator Rate
 *  Calculator and the Collaboration & Income Tracker as tabs. Each tab is mounted the first time it is opened and
 *  then kept mounted (just hidden), so a half-filled invoice or rate
 *  calculation is not lost when switching between them. */
export default function JustJiniPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const active = parseTab(searchParams.get('tab') ?? readLastTab());

  // Reopening the app without a ?tab= lands on the tab used last.
  useEffect(() => {
    try { localStorage.setItem(LAST_TAB_KEY, active); } catch { /* storage unavailable */ }
  }, [active]);
  const [visited, setVisited] = useState<Set<JiniTab>>(() => new Set([active]));

  // Mount a tab the first time it is shown (adjusting state during render,
  // the React-recommended way to derive state from a changed value).
  if (!visited.has(active)) setVisited(new Set(visited).add(active));

  const selectTab = (tab: string) => {
    if (tab === active) return;
    setSearchParams({ tab }, { replace: true });
  };

  const fallback = <div className="py-14 flex justify-center"><JiniLoader className="h-9 w-9" /></div>;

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
      <div role="tabpanel" id="jini-panel-collabs" aria-labelledby="jini-tab-collabs" hidden={active !== 'collabs'}>
        {visited.has('collabs') && (
          <Suspense fallback={fallback}>
            <CollabTracker />
          </Suspense>
        )}
      </div>
    </JustJiniLayout>
  );
}
