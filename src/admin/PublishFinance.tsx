import { useState } from 'react';
import { supabase } from '../services/supabase';
import { useConfirm } from '../components/ui/useConfirm';
import { money, outlineBtn, primary } from './salesCredit';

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
  const confirm = useConfirm();
  async function publish(final: boolean) {
    const summary =
      money(revenue) + ' revenue · ' + money(costs) + ' costs · ' + seats + ' booked travellers';
    const ok = await confirm({
      title: final ? 'Finalise commissions?' : 'Publish estimate?',
      message: final
        ? 'Confirm the trip has ended and attendance, receipts and costs are reconciled. This permanently locks the commission calculation and cannot be undone.\n\n' + summary
        : 'This shares the current estimate with credited salespeople. You can republish it later after changes.\n\n' + summary,
      confirmLabel: final ? 'Finalise' : 'Publish',
      cancelLabel: 'Cancel',
      variant: final ? 'danger' : 'default',
    });
    if (!ok) return;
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
          ? 'Finalised. Review payouts in Referral Payouts.'
          : 'Estimate published.'),
    );
    setBusy(false);
  }
  return (
    <>
      <button type="button" className={outlineBtn + ' !min-h-9 !py-1 !text-xs'} disabled={busy || !seats} onClick={() => publish(false)}>
        Publish estimate
      </button>
      <button type="button" className={primary + ' col-span-2 !min-h-9 !py-1 !text-xs'} disabled={busy || !seats} onClick={() => publish(true)}>
        Finalise
      </button>
      <p role="status" className="col-span-2 basis-full text-xs text-dark-muted empty:hidden">{message}</p>
    </>
  );
}
