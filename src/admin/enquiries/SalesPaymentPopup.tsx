import { useEffect, useState } from 'react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import PaymentHistoryList from './PaymentHistoryList';
import { getPaymentsForEnquiry } from '../../services/api';
import { formatPrice } from '../../utils/utils-index';
import { paymentBalance, paymentStatus, refundStatus } from './AdminEnquiriesShared';
import type { Enquiry, Payment } from '../../types/types-index';

/** Payment popup for sales logins: the same figures and ledger admin sees, read-only.
 *  Money is collected through the referral payment form on the customer's page,
 *  so "Collect payment" hands over to it. */
export default function SalesPaymentPopup({
  enquiry, onClose, onCollect,
}: {
  enquiry: Enquiry | null;
  onClose: () => void;
  onCollect?: (id: string) => void;
}) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const id = enquiry?.id;

  useEffect(() => {
    if (!id) return;
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show the spinner right away for the newly opened enquiry
    setLoading(true);
    getPaymentsForEnquiry(id)
      .then(rows => { if (live) setPayments(rows); })
      .catch(err => { console.error(err); if (live) setPayments([]); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [id]);

  if (!enquiry) return null;
  const status = paymentStatus(enquiry);
  const balance = paymentBalance(enquiry);
  const refund = refundStatus(enquiry);
  const canCollect = !!onCollect && enquiry.journey_stage !== 'new_enquiry' && !enquiry.cancelled_at && !enquiry.is_no_show
    && (balance == null || balance > 0);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Payment"
      size="sm"
      footer={(
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
          {canCollect && <Button size="sm" onClick={() => onCollect?.(enquiry.id)}>Collect payment</Button>}
        </div>
      )}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-dark font-semibold truncate">{enquiry.full_name}</p>
          <span className={`shrink-0 text-xs font-button font-semibold px-2 py-1 rounded-full ${status.color}`}>{status.label}</span>
        </div>
        <div className="grid grid-cols-3 gap-3 bg-background-warm/50 rounded-md px-3 py-3">
          <div>
            <p className="text-dark-muted text-xs">Total</p>
            <p className="text-dark text-sm font-semibold">{enquiry.total_amount ? formatPrice(enquiry.total_amount) : 'Not set'}</p>
          </div>
          <div>
            <p className="text-dark-muted text-xs">Paid</p>
            <p className="text-success-fg text-sm font-semibold">{formatPrice(enquiry.amount_paid || 0)}</p>
          </div>
          <div>
            <p className="text-dark-muted text-xs">Balance</p>
            <p className="text-warning-fg text-sm font-semibold">{balance == null ? '-' : formatPrice(balance)}</p>
          </div>
        </div>
        <p className="text-dark-muted text-xs bg-background-warm rounded-md px-3 py-2">Viewing only. Tap Take on this enquiry to record payments on it.</p>
        {refund && <p className={`text-xs font-medium px-2 py-1 rounded-full inline-block ${refund.color}`}>{refund.label}</p>}
        {enquiry.balance_due_date && !enquiry.is_paid && !enquiry.cancelled_at && (
          <p className="text-dark-muted text-xs">Balance due by {enquiry.balance_due_date}</p>
        )}
        <PaymentHistoryList
          payments={payments}
          loading={loading}
          discountAmount={enquiry.discount_amount}
          discountReason={enquiry.discount_reason}
        />
      </div>
    </Modal>
  );
}
