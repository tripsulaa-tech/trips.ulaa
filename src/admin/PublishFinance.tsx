import { useState } from 'react';
import { supabase } from '../services/supabase';
import { action, money, primary } from './salesCredit';

export default function PublishFinance({
  trip,
  revenue,
  costs,
  seats,
}: {
  trip: string;
  revenue: number;
  costs: number;
  seats: number;
}) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function publish(final: boolean) {
    if (
      !confirm(
        (final
          ? 'Confirm the trip has ended and attendance, receipts and costs are reconciled. This permanently locks the commission calculation.'
          : 'Publish this estimate to credited salespeople?') +
          '\n' +
          money(revenue) +
          ' revenue · ' +
          money(costs) +
          ' costs · ' +
          seats +
          ' booked travellers',
      )
    )
      return;
    setBusy(true);
    const { error } = await supabase.rpc('publish_sales_finance', {
      p_trip: trip,
      p_revenue: revenue,
      p_costs: costs,
      p_seats: seats,
      p_final: final,
    });
    setMessage(
      error?.message ??
        (final
          ? 'Finalised. Review payouts in Referrals & earnings.'
          : 'Estimate published.'),
    );
    setBusy(false);
  }
  return (
    <div className="border-t mt-3 pt-3 space-y-2">
      <strong>Sales commissions</strong>
      <p className="text-xs text-dark-muted">
        Share these totals with credited salespeople. Profit is divided across{' '}
        {seats} booked travellers. Republish estimates after changes.
        Finalisation locks these figures.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          className={action}
          disabled={busy || !seats}
          onClick={() => publish(false)}
        >
          Publish estimate
        </button>
        <button
          className={primary}
          disabled={busy || !seats}
          onClick={() => publish(true)}
        >
          Finalise commissions
        </button>
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
