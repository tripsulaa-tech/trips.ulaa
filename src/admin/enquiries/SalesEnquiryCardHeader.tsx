import { CaretDown, Phone } from '@phosphor-icons/react';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import OwnershipChip from './OwnershipChip';
import { listStatusBadge, nextReminderDate } from './AdminEnquiryCommon';
import { paymentStatus, paymentBalance, paymentFilterKey } from './AdminEnquiriesShared';
import type { Enquiry, UpcomingTrip } from '../../types/types-index';
import { formatDate, formatPrice, getWhatsAppLink } from '../../utils/utils-index';

/** The next reminder in plain words: "2 days late", "Today" or the date. */
function reminderChip(e: Enquiry) {
  const next = nextReminderDate(e);
  if (!next) return null;
  const todayStr = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const days = Math.round((Date.parse(next.slice(0, 10)) - Date.parse(todayStr)) / 86400000);
  if (days < 0) return { label: `${-days} ${days === -1 ? 'day' : 'days'} late`, color: 'bg-danger-bg text-danger-fg' };
  if (days === 0) return { label: 'Today', color: 'bg-warning-bg text-warning-fg' };
  return { label: formatDate(next, { day: 'numeric', month: 'short', year: undefined }), color: 'bg-info-bg text-info-fg' };
}

/** Payment label only when the stage label doesn't already say it. */
function paymentNote(e: Enquiry) {
  const key = paymentFilterKey(e);
  if (!e.cancelled_at) {
    if ((key === 'unpaid' || key === 'not_set') && ['new_enquiry', 'contacted', 'advance_pending'].includes(e.journey_stage)) return null;
    if (key === 'paid' && e.journey_stage === 'fully_paid') return null;
  }
  const balance = key === 'partial' ? paymentBalance(e) : null;
  return balance ? { label: `Due ${formatPrice(balance)}`, color: 'bg-warning-bg text-warning-fg' } : paymentStatus(e);
}

interface Props {
  enquiry: Enquiry;
  trip?: UpcomingTrip;
  isOpen: boolean;
  onToggle: () => void;
}

export default function SalesEnquiryCardHeader({ enquiry: e, trip, isOpen, onToggle }: Props) {
  const stage = listStatusBadge(e);
  const reminder = reminderChip(e);
  const payment = paymentNote(e);
  const tripLine = [
    e.trip_id ? e.trip_title : 'No trip yet',
    trip && formatDate(trip.start_date, { day: 'numeric', month: 'short', year: undefined }),
  ].filter(Boolean).join(', ');
  const contact = "relative after:absolute after:-inset-1.5 after:content-[''] flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary active:bg-primary active:text-white outline-none focus-visible:ring-2 focus-visible:ring-primary";

  return (
    <div className="flex-1 min-w-0">
      <button type="button" onClick={onToggle} aria-expanded={isOpen}
        className="w-full text-left min-h-[44px] outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0 text-base font-semibold text-dark [overflow-wrap:anywhere]">{e.full_name}</span>
          <span className="flex items-center gap-2 shrink-0">
            {reminder && <span className={`text-xs font-button font-semibold px-2 py-0.5 rounded-md whitespace-nowrap ${reminder.color}`}>{reminder.label}</span>}
            <CaretDown size={16} className={`text-dark-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
          </span>
        </span>
        <span className="flex gap-1 text-xs text-dark-muted">
          <span className={isOpen ? 'min-w-0' : 'truncate'}>{tripLine}</span>
          {!!e.group_size && e.group_size > 1 && <span className="shrink-0">· {e.group_size} people</span>}
        </span>
      </button>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex flex-wrap items-center gap-1.5">
          <span className={`inline-flex items-center gap-1 text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${stage.color}`}>
            <stage.icon size={12} aria-hidden="true" /> {stage.label}
          </span>
          {payment && <span className={`text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${payment.color}`}>{payment.label}</span>}
          <OwnershipChip id={e.id} show="action" />
        </div>
        {e.phone && (
          <div className="flex gap-3 shrink-0">
            <a href={`tel:${e.phone}`} className={contact} aria-label={`Call ${e.full_name}`} title="Call">
              <Phone size={16} aria-hidden="true" />
            </a>
            <a href={getWhatsAppLink(e.phone, `Hi ${e.full_name.trim().split(/\s+/)[0]}, following up on your ${e.trip_title ? `${e.trip_title} ` : ''}enquiry with Ulaa - `)}
              target="_blank" rel="noopener noreferrer" className={contact} aria-label={`Message ${e.full_name} on WhatsApp`} title="WhatsApp">
              <WhatsAppIcon size={16} aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
