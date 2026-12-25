// Header card (name, badges, Booking ID, top-level quick actions) — split
// out of AdminEnquiryDetail.tsx. Recomputes its own badges from `enquiry`
// via the shared pure helpers rather than taking them as props, so the
// parent doesn't have to thread jb/food/etc. through.
import {
  Users, User, CalendarDot as CalendarClock, XCircle, UserMinus, SignIn as LogIn, Copy, Baby,
  FileText, ShareNetwork as Share2, EnvelopeSimple, Eye, Pencil,
} from '@phosphor-icons/react';
import Button from '../../components/ui/Button';
import ActionsMenu from '../../components/ui/ActionsMenu';
import type { ActionMenuItem } from '../../components/ui/ActionsMenu';
import FoodMark from '../../components/ui/FoodMark';
import type { Enquiry } from '../../types/types-index';
import { formatDate, getInitials } from '../../utils/utils-index';
import { isPremiumPackage } from '../../utils/tripOptions';
import {
  foodBadge, foodPreferenceKey, journeyBadge, nextManualAction, isNotInterested,
  canMarkNotInterested, closedReasonLabel, canSetFollowUp, followUpStatus,
} from './AdminEnquiryCommon';
import type { InvoiceAction } from './AdminEnquiryCommon';
import { isCancelled, bookingStateBadge, attendanceBadge } from './AdminEnquiriesShared';
import { usePermissions } from '../../context/useAuth';

interface AdminEnquiryHeaderCardProps {
  enquiry: Enquiry;
  // When given, a pencil next to the name opens the Traveller & Trip popup (desktop).
  onOpenTraveller?: () => void;
  busyAction: boolean;
  busyStatus: boolean;
  busyFollowUp: boolean;
  onCopyBookingId: () => void;
  onAdvance: () => void;
  onMarkNotInterested: () => void;
  onOpenFollowUp: () => void;
  rowActions: ActionMenuItem[];
  // Shown as their own icon buttons next to Set Follow-up/the "⋮" menu
  // (instead of living only inside that menu) — same treatment as the
  // Invoices & Payments table's per-row actions, since there's room for
  // them right here too. Both optional; only relevant once a booking
  // exists, so callers only need to pass them for that case.
  onDownloadInvoice?: () => void;
  onShareInvoice?: () => void;
  // Opens a pre-filled booking-confirmation email in the admin's own mail
  // client (mailto:) — see src/utils/bookingEmail.ts. Only meaningful once
  // there's a booking (same gate as Download/Share above) and an email
  // address on file, so callers only pass it when both hold.
  onEmailBooking?: () => void;
  // How many booking emails have gone out so far (null = none yet), shown
  // beside the Email button. Comes from the activity log.
  emailStat?: { count: number; lastSentAt: string } | null;
  // Opens a read-only preview of that same booking-confirmation email
  // (subject/recipient/rendered HTML) without sending anything — lets the
  // admin check it looks right before using the Email button above. Same
  // gating as onEmailBooking (booking + email on file).
  onPreviewEmail?: () => void;
  // Which one of Download/Share/Email is currently in flight — only that
  // one button disables; the other two stay clickable on the same row.
  invoiceBusyAction?: InvoiceAction | null;
}

export default function AdminEnquiryHeaderCard({
  enquiry, busyAction, busyStatus, busyFollowUp, onCopyBookingId,
  onAdvance, onMarkNotInterested, onOpenFollowUp, rowActions,
  onDownloadInvoice, onShareInvoice, onEmailBooking, onPreviewEmail, invoiceBusyAction, emailStat, onOpenTraveller,
}: AdminEnquiryHeaderCardProps) {
  const { can } = usePermissions();
  const jb = journeyBadge(enquiry);
  const nma = nextManualAction(enquiry, can('lifecycle'));
  const food = foodBadge(enquiry);

  // With a single action there is nothing to choose from, so it shows as a button instead of a ⋮ menu.
  const only = rowActions.length === 1 ? rowActions[0] : null;
  const moreActions = only ? (
    <Button variant="primary" size="sm" onClick={only.onClick} disabled={busyAction || busyStatus || only.disabled} className="!px-3 !gap-1.5 text-xs whitespace-nowrap flex-1 basis-0 sm:flex-none sm:basis-auto max-sm:!min-h-9 max-sm:!py-1.5">
      {only.icon && <only.icon size={14} aria-hidden="true" />} {only.label}
    </Button>
  ) : (
    <ActionsMenu items={rowActions} disabled={busyAction || busyStatus} variant="plain" />
  );

  return (
    <div className="bg-white rounded-lg shadow-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex items-start gap-3">
          {/* Bigger, on-theme avatar circle (primary tint) showing the
              traveller's initials rather than a generic person icon —
              sized to sit alongside the full name+badges block, not just
              the name line — so it reads as "here's who this card is
              about" rather than a decoration on the first line only. */}
          <span className="shrink-0 w-16 h-16 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center text-xl font-display font-bold">
            {getInitials(enquiry.full_name)}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-xl font-bold text-dark truncate">{enquiry.full_name}</h2>
              {onOpenTraveller && (
                <button
                  type="button"
                  onClick={onOpenTraveller}
                  title="Traveller & Trip details"
                  aria-label="Open Traveller & Trip details"
                  className="shrink-0 w-7 h-7 rounded-full bg-primary/10 inline-flex items-center justify-center text-primary hover:bg-primary hover:text-white transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                >
                  <Pencil size={13} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
            {/* Hidden once cancelled: the stage it had reached (e.g.
                "Balance Pending") implies money is still owed and sat
                next to a Cancelled badge, contradicting it. The Booking
                Journey card below still shows where it stood. */}
            {!isCancelled(enquiry) && (
              <span title={`Booking Journey: ${jb.label}`} className={`inline-flex items-center gap-1 text-xs max-sm:text-2xs font-button font-semibold px-2 py-1 max-sm:py-0.5 rounded-full whitespace-nowrap ${jb.color}`}>
                <jb.icon size={12} className="shrink-0" aria-hidden="true" /> {jb.label}
              </span>
            )}
            {isPremiumPackage(enquiry.package_name) && (
              <span title="Trip package this traveler chose" className="premium-gold-border inline-flex items-center text-xs max-sm:text-2xs font-button font-semibold px-2 py-1 max-sm:py-0.5 rounded-md whitespace-nowrap">
                <span className="premium-gold-text">{enquiry.package_name}</span>
              </span>
            )}
            {/* Booking State — independent of Booking Journey above, per
                CRM spec section 3. Only shown once there's an actual
                booking (cancelling a bare lead is "Not Interested", not
                this), and only called out when Cancelled — "Active" is
                the unremarkable default and would just add noise next to
                a Journey badge that already implies it. */}
            {isCancelled(enquiry) && !enquiry.is_no_show && (
              <span title="Booking State" className={`inline-flex items-center gap-1 text-xs max-sm:text-2xs font-button font-semibold px-2 py-1 max-sm:py-0.5 rounded-full whitespace-nowrap ${bookingStateBadge(enquiry).color}`}>
                <XCircle size={12} className="shrink-0" aria-hidden="true" /> {bookingStateBadge(enquiry).label}
              </span>
            )}
            {/* Attendance — independent of Journey/State, per CRM spec
                section 4. Only shown once it's meaningful (checked in or
                a recorded no-show); "Not Started" beforehand is implied
                by the Journey badge not yet reaching Checked In. */}
            {/* The Journey badge already reads "Checked In" once the stage is
                checked_in, so only add this one when it tells something new
                (a no-show, or checked in while the journey stage lags). */}
            {((enquiry.is_no_show) || (enquiry.checked_in_at && enquiry.journey_stage !== 'checked_in')) && (
              <span title="Attendance" className={`inline-flex items-center gap-1 text-xs max-sm:text-2xs font-button font-semibold px-2 py-1 max-sm:py-0.5 rounded-full whitespace-nowrap ${attendanceBadge(enquiry).color}`}>
                <LogIn size={12} className="shrink-0" aria-hidden="true" /> {attendanceBadge(enquiry).label}
              </span>
            )}
            {isNotInterested(enquiry) && (
              <span title={closedReasonLabel(enquiry) ? `Closed - ${closedReasonLabel(enquiry)}` : 'Closed - this was just a query, no booking followed'} className="inline-flex items-center gap-1 text-xs max-sm:text-2xs font-button font-semibold px-2 py-1 max-sm:py-0.5 rounded-md whitespace-nowrap bg-danger-bg text-danger-fg">
                <UserMinus size={12} className="shrink-0" aria-hidden="true" /> Not Interested{closedReasonLabel(enquiry) ? ` - ${closedReasonLabel(enquiry)}` : ''}
              </span>
            )}
            {/* Set once an Add-on with the "Child fare" preset has
                been added (see PaymentFormFields's Child Fare
                chip) — see enquiry.has_child_addon's doc comment. Purely
                informational; check the Invoices card below for the
                actual charge. */}
            {enquiry.has_child_addon && (
              <span title="A Child Fare add-on has been added to this booking - see Invoices below" className="inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-2 py-0.5 rounded-md whitespace-nowrap bg-background-warm text-dark-muted">
                <Baby size={10} aria-hidden="true" /> Bringing a Child
              </span>
            )}
            {followUpStatus(enquiry) && (
              <button
                onClick={onOpenFollowUp}
                disabled={busyFollowUp}
                title="Click to change the follow-up date"
                className={`inline-flex items-center gap-1 text-xs max-sm:text-2xs font-button font-semibold px-2 py-1 max-sm:py-0.5 rounded-md whitespace-nowrap hover:opacity-80 transition-opacity disabled:opacity-50 ${followUpStatus(enquiry)!.color} min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
              >
                <CalendarClock size={12} className="shrink-0" aria-hidden="true" /> {followUpStatus(enquiry)!.label}
              </button>
            )}
            {enquiry.group_size && enquiry.group_size > 1 ? (
              <span title={`Part of a group booking of ${enquiry.group_size} - this is traveler #${enquiry.group_seq}`} className="inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-2 py-0.5 rounded-md whitespace-nowrap bg-background-warm text-dark-muted">
                <Users size={10} aria-hidden="true" /> Group of {enquiry.group_size} · seat {enquiry.group_seq}
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-2 py-0.5 rounded-md whitespace-nowrap bg-background-warm text-dark-muted">
                <User size={10} aria-hidden="true" /> Solo
              </span>
            )}
            <span className={`inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${food.color}`}>
              <FoodMark type={foodPreferenceKey(enquiry)} size={10} /> {food.label}
            </span>
            </div>
            {/* Active/Cancelled + when this enquiry came in — now sits
                left-aligned directly under the name/badges block it's
                describing (previously lived right-aligned in the top-right
                corner alongside Set Follow-up/the action buttons, which
                grouped it visually with those instead). */}
            {enquiry.booking_id && (
              <div className="mt-1.5 flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                {/* Cancelled wins; otherwise a finished trip reads "Trip
                    Completed" (neutral) instead of "Active Enquiry", which
                    only meant "not cancelled" and was misleading once the
                    trip was over. */}
                {(() => {
                  const cancelled = isCancelled(enquiry);
                  const finished = !cancelled && (enquiry.booking_status === 'completed' || enquiry.journey_stage === 'completed');
                  const noShow = cancelled && enquiry.is_no_show;
                  const tone = noShow ? 'text-warning-fg' : cancelled ? 'text-danger-fg' : finished ? 'text-dark-muted' : 'text-success-fg';
                  const dot = noShow ? 'bg-gold-700' : cancelled ? 'bg-danger-fg' : finished ? 'bg-dark-muted' : 'bg-success-fg';
                  return (
                    <p className={`inline-flex items-center gap-1.5 text-xs font-button font-semibold ${tone}`}>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} aria-hidden="true" />
                      {cancelled
                        ? (enquiry.cancelled_at
                            ? `${noShow ? 'No Show · ' : ''}Cancelled on ${formatDate(enquiry.cancelled_at, { day: 'numeric', month: 'short', year: 'numeric' })}`
                            : (noShow ? 'No Show' : 'Cancelled'))
                        : finished ? 'Trip Completed' : 'Active Enquiry'}
                    </p>
                  );
                })()}
                <p className="text-dark-muted text-2xs">· Created on {formatDate(enquiry.created_at, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </div>
            )}
          </div>
        </div>
        <div className="flex w-full sm:w-auto flex-col items-end gap-2 shrink-0">
          <div className="flex flex-nowrap items-center justify-end gap-1.5 min-w-0 w-full sm:w-auto">
          {nma && (
            <Button variant="primary" size="sm" onClick={onAdvance} disabled={busyAction} className="!px-3 !gap-1.5 text-xs whitespace-nowrap flex-1 basis-0 sm:flex-none sm:basis-auto max-sm:!min-h-9 max-sm:!py-1.5">
              <nma.icon size={14} aria-hidden="true" /> {nma.label}
            </Button>
          )}
          {canMarkNotInterested(enquiry) && (
            <Button variant="outline" size="sm" onClick={onMarkNotInterested} disabled={busyAction || busyStatus} className="!px-3 !gap-1.5 text-xs whitespace-nowrap flex-1 basis-0 sm:flex-none sm:basis-auto max-sm:!min-h-9 max-sm:!py-1.5">
              <UserMinus size={14} aria-hidden="true" /> Not Interested
            </Button>
          )}
          {/* When there's no booking yet, Follow-up + the 3-dot menu stay
              here at the top of the header. Once a booking exists, they
              move down next to the Booking ID row directly below the
              header instead. */}
          {!enquiry.booking_id && (
            <>
              {canSetFollowUp(enquiry) && !followUpStatus(enquiry) && (
                <Button variant="primary" size="sm" onClick={onOpenFollowUp} disabled={busyAction || busyFollowUp} className="!px-3 !gap-1.5 text-xs whitespace-nowrap max-sm:!min-h-9 max-sm:!py-1.5">
                  <CalendarClock size={14} aria-hidden="true" /> Set Follow-up
                </Button>
              )}
              {moreActions}
            </>
          )}
          </div>
        </div>
      </div>

      {/* Booking ID, moved up here (right below the name/badges row),
          with Follow-up + the 3-dot actions menu alongside it — used to
          live inside the Booking Journey card below, but that pushed it
          too far from the header for how often it's referenced. */}
      {enquiry.booking_id && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-background-warm">
          <div className="min-w-0">
            <p className="text-dark-muted text-xs">Booking ID</p>
            <div className="flex items-center gap-1.5">
              <p className="text-dark text-sm font-mono truncate">{enquiry.booking_id}</p>
              <button
                type="button"
                onClick={onCopyBookingId}
                aria-label="Copy Booking ID"
                title="Copy Booking ID"
                className="shrink-0 p-1 rounded-full text-dark-muted hover:text-primary hover:bg-background-warm transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
              >
                <Copy size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 min-w-0">
            {canSetFollowUp(enquiry) && !followUpStatus(enquiry) && (
              <Button variant="primary" size="sm" onClick={onOpenFollowUp} disabled={busyAction || busyFollowUp} className="!px-3 !gap-1.5 text-xs whitespace-nowrap">
                <CalendarClock size={14} aria-hidden="true" /> Set Follow-up
              </Button>
            )}
            {onDownloadInvoice && (
              <button
                type="button"
                onClick={onDownloadInvoice}
                disabled={invoiceBusyAction === 'download'}
                title="Download Invoice"
                aria-label="Download Invoice"
                className="w-9 h-9 min-h-[36px] flex items-center justify-center rounded-full border-2 border-primary/30 text-primary hover:bg-primary hover:text-white hover:border-primary disabled:opacity-50 transition-colors shrink-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
              >
                <FileText size={15} aria-hidden="true" />
              </button>
            )}
            {onShareInvoice && (
              <button
                type="button"
                onClick={onShareInvoice}
                disabled={invoiceBusyAction === 'share'}
                title="Share Invoice"
                aria-label="Share Invoice"
                className="w-9 h-9 min-h-[36px] flex items-center justify-center rounded-full border-2 border-primary/30 text-primary hover:bg-primary hover:text-white hover:border-primary disabled:opacity-50 transition-colors shrink-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
              >
                <Share2 size={15} aria-hidden="true" />
              </button>
            )}
            {onPreviewEmail && (
              <button
                type="button"
                onClick={onPreviewEmail}
                title="Preview Booking Confirmation Email"
                aria-label="Preview Booking Confirmation Email"
                className="w-9 h-9 min-h-[36px] flex items-center justify-center rounded-full border-2 border-primary/30 text-primary hover:bg-primary hover:text-white hover:border-primary disabled:opacity-50 transition-colors shrink-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
              >
                <Eye size={15} aria-hidden="true" />
              </button>
            )}
            {onEmailBooking && (
              <button
                type="button"
                onClick={onEmailBooking}
                disabled={invoiceBusyAction === 'email'}
                title={emailStat
                  ? `Email Booking Confirmation - emailed ${emailStat.count} time${emailStat.count === 1 ? '' : 's'}, last sent ${formatDate(emailStat.lastSentAt, { day: 'numeric', month: 'short', year: 'numeric' })}`
                  : 'Email Booking Confirmation - not emailed yet'}
                aria-label={emailStat ? `Email Booking Confirmation, emailed ${emailStat.count} time${emailStat.count === 1 ? '' : 's'}` : 'Email Booking Confirmation, not emailed yet'}
                className="relative w-9 h-9 min-h-[36px] flex items-center justify-center rounded-full border-2 border-primary/30 text-primary hover:bg-primary hover:text-white hover:border-primary disabled:opacity-50 transition-colors shrink-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
              >
                <EnvelopeSimple size={15} aria-hidden="true" />
                {/* Count of booking emails sent so far; grey 0 until the first one goes out. */}
                <span
                  aria-hidden="true"
                  className={`absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full border-2 border-white text-2xs font-button font-bold leading-none flex items-center justify-center ${emailStat ? 'bg-success-fg text-white' : 'bg-dark-muted text-white'}`}
                >
                  {emailStat ? emailStat.count : 0}
                </span>
              </button>
            )}
            {moreActions}
          </div>
        </div>
      )}
    </div>
  );
}
