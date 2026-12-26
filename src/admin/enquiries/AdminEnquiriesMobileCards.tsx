import OwnershipChip from './OwnershipChip';
import SalesEnquiryCardHeader from './SalesEnquiryCardHeader';
import type { MutableRefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import {
  ChatCircle as MessageCircle,
  CaretDown as ChevronDown,
  CurrencyInr as IndianRupee,
  Users,
  User,
  CalendarDot as CalendarClock,
  Briefcase,
  Bird,
  Baby,
  FileText,
  ShareNetwork as Share2,
  ArrowRight,
  Phone as PhoneIcon,
  EnvelopeSimple,
} from '@phosphor-icons/react';
import Button from '../../components/ui/Button';
import FoodMark from '../../components/ui/FoodMark';
import { MobilePaginationFooter } from '../../components/ui/DataTableChrome';
import ActionsMenu from '../../components/ui/ActionsMenu';
import type { ActionMenuItem } from '../../components/ui/ActionsMenu';
import type { Enquiry, UpcomingTrip } from '../../types/types-index';
import { formatPrice, getWhatsAppLink } from '../../utils/utils-index';
import { isPremiumPackage } from '../../utils/tripOptions';
import {
  listStatusBadge, nextManualAction,
  closedReasonLabel, canSetFollowUp, followUpStatus,
  canSetBookingFollowUp, bookingFollowUpStatus,
} from './AdminEnquiryCommon';
import type { InvoiceAction } from './AdminEnquiryCommon';
import { isGeneralContactMessage, groupColorFor } from './enquiryGrouping';
import { paymentStatus, paymentBalance, paymentFilterKey, refundStatus } from './AdminEnquiriesShared';
import { realEmail } from '../../utils/placeholderEmail';
import { usePermissions } from '../../context/useAuth';

// Phosphor doesn't ship a real WhatsApp glyph (ChatCircle/ChatsCircle are
// generic speech-bubble icons, not the recognizable WhatsApp mark) — same
// path used elsewhere (DataTableChrome's ContactQuickLinks, the Activity
// Timeline, AdminEnquiryTravellerCard's own WhatsApp row) so this card's
// WhatsApp icon matches everywhere else it appears.
function WhatsAppGlyph({ size }: { size: number }) {
  return (
    <WhatsAppIcon size={size} aria-hidden="true" />
  );
}

interface AdminEnquiriesMobileCardsProps {
  // Data for the current page
  paginatedEnquiries: Enquiry[];
  trips: UpcomingTrip[];
  enquiriesSafePage: number;
  enquiriesRangeStart: number;
  enquiriesRangeEnd: number;
  enquiriesTotalPages: number;
  totalFiltered: number;
  setCurrentPage: (page: number) => void;

  // Expand/collapse
  expandedId: string | null;
  setExpandedId: (id: string | null) => void;

  // Selection
  selectedIds: Set<string>;
  toggleSelectOne: (id: string) => void;
  /** Checkboxes are hidden until the page's "Select all" is tapped. */
  selectMode: boolean;

  // Grouping / highlight
  activeGroup: { key: string; title: string; trip?: UpcomingTrip } | null;
  highlightId: string | null;
  groupColor: (e: Enquiry) => ReturnType<typeof groupColorFor>;
  groupLabel: (e: Enquiry) => string;
  cardRefs: MutableRefObject<Record<string, HTMLElement | null>>;

  // Row actions
  updating: string | null;
  invoiceBusy: { id: string; action: InvoiceAction } | null;
  handleDownloadInvoice: (e: Enquiry) => void;
  handleShareInvoice: (e: Enquiry) => void;
  handleSendBookingEmail: (e: Enquiry) => void;
  openPayment: (e: Enquiry) => void;
  openFollowUpModal: (e: Enquiry) => void;
  setBookingFollowUpTarget: (e: Enquiry) => void;
  handleAdvance: (e: Enquiry) => void;
  buildRowActions: (e: Enquiry) => ActionMenuItem[];
}

/** Mobile card-list view of the enquiries list (tap a card to expand full
 *  details), plus its own "Showing X–Y of N" + pagination footer —
 *  extracted from AdminEnquiries.tsx's JSX return (see that file's history
 *  for the original single-component version). Purely presentational, same
 *  as AdminEnquiriesDesktopTable: every piece of state and every handler is
 *  owned by AdminEnquiries (via its hooks) and passed in as props. */
export default function AdminEnquiriesMobileCards({
  paginatedEnquiries, trips, enquiriesSafePage, enquiriesRangeStart, enquiriesRangeEnd,
  enquiriesTotalPages, totalFiltered, setCurrentPage,
  expandedId, setExpandedId,
  selectedIds, toggleSelectOne, selectMode,
  activeGroup, highlightId, groupColor, groupLabel, cardRefs,
  updating, invoiceBusy, handleDownloadInvoice, handleShareInvoice, handleSendBookingEmail,
  openPayment, openFollowUpModal, setBookingFollowUpTarget, handleAdvance, buildRowActions,
}: AdminEnquiriesMobileCardsProps) {
  const { can, isSales } = usePermissions();
  const navigate = useNavigate();

  return (
    <>
      {/* Mobile: tap a card to expand full details */}
      <div className="sm:hidden space-y-3">
        {paginatedEnquiries.map((e, idx) => {
          const jb = listStatusBadge(e);
          const nma = nextManualAction(e, can('lifecycle'));
          const isOpen = expandedId === e.id;
          const isHighlighted = highlightId === e.id;
          const clr = groupColor(e);
          // Cancelled bookings only keep what is still relevant: contact, trip, what was
          // paid / refunded, invoices, Reactivate and Delete. Age/Food, new-payment and
          // booking-confirmation actions are hidden. A payment can only be recorded here
          // while a refund is still owed.
          const cancelled = !!e.cancelled_at;
          const refundPending = cancelled && !e.is_no_show && !!refundStatus(e)?.label.startsWith('Refund pending');
          // Bottom row always shows exactly two buttons: the action that fits this
          // enquiry's state (next journey step, refund / reactivate when cancelled,
          // payment once booked, reopen when closed ...) and View Full CRM. Every other
          // action lives in the ⋮ menu beside them.
          const followItems: ActionMenuItem[] = [];
          if (followUpStatus(e) || canSetFollowUp(e)) {
            followItems.push({ label: followUpStatus(e)?.label || 'Set callback', icon: CalendarClock, onClick: () => openFollowUpModal(e) });
          }
          if (bookingFollowUpStatus(e) || canSetBookingFollowUp(e)) {
            followItems.push({ label: bookingFollowUpStatus(e)?.label || 'Reminder', icon: CalendarClock, onClick: () => setBookingFollowUpTarget(e) });
          }
          const payItem: ActionMenuItem | null =
            e.journey_stage === 'new_enquiry' || (!can('payments') && (e.cancelled_at || e.is_no_show)) || (cancelled && !refundPending)
              ? null
              : {
                  label: cancelled ? 'Record Refund' : !can('payments') ? 'Record Payment' : paymentFilterKey(e) === 'paid' ? 'Add Charge' : 'Add Payment',
                  icon: IndianRupee,
                  onClick: () => openPayment(e),
                };
          const rowItems = buildRowActions(e);
          const rowItem = (label: string) => rowItems.find(i => i.label === label) ?? null;
          let stateItem: ActionMenuItem | null = null;
          if (nma) stateItem = { label: nma.label, icon: nma.icon, onClick: () => handleAdvance(e) };
          else if (cancelled) stateItem = (refundPending ? payItem : null) ?? rowItem('Reactivate Booking');
          else stateItem = rowItem('Reopen Enquiry') ?? payItem;
          if (!stateItem) stateItem = followItems[0] ?? rowItems.find(i => !i.danger) ?? null;
          const menuItems = [...followItems, ...(payItem ? [payItem] : []), ...rowItems].filter(i => i !== stateItem);
          return (
            <motion.div
              key={e.id}
              ref={(el) => { cardRefs.current[e.id] = el; }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={`bg-white rounded-lg shadow-card overflow-hidden transition-shadow duration-1000 ${
                isHighlighted ? 'ring-2 ring-primary/40' : ''
              }`}
            >
              <div className={`w-full flex items-center gap-1.5 px-3 py-2.5 ${clr ? clr.row : ''}`}>
                {can('bulkEnquiries') && selectMode && (<label className="shrink-0 flex items-center justify-center w-11 h-11 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(e.id)}
                    onChange={() => toggleSelectOne(e.id)}
                    aria-label={`Select ${e.full_name}`}
                    className="w-5 h-5 rounded-md border-background-warm accent-primary cursor-pointer"
                  />
                </label>)}
              {isSales ? (
                <SalesEnquiryCardHeader enquiry={e} trip={trips.find(t => t.id === e.trip_id)} isOpen={isOpen}
                  onToggle={() => setExpandedId(isOpen ? null : e.id)} />
              ) : (
              <button
                onClick={() => setExpandedId(isOpen ? null : e.id)}
                aria-expanded={isOpen}
                className="flex-1 min-w-0 flex flex-col text-left py-2.5 pr-1 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                <div className="w-full flex items-start justify-between gap-3">
                  <p className="font-medium text-sm text-dark flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0 flex-1">
                    <span className="text-dark-muted text-xs font-normal shrink-0">#{idx + 1}</span>
                    <span className="min-w-0 max-w-full break-words [overflow-wrap:anywhere]">{e.full_name}</span>
                    <OwnershipChip id={e.id} />
                    {e.package_type === 'early_bird' && (
                      <span
                        title="Early Bird"
                        className="inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-1.5 py-0.5 rounded-md bg-gold-50 text-gold-700 shrink-0"
                      >
                        <Bird size={11}  aria-hidden="true" />
                      </span>
                    )}
                    {!e.trip_id && !activeGroup && (
                      <span
                        title={isGeneralContactMessage(e) ? 'A "Contact Us" message from the website - not linked to any trip' : 'Logged without picking a trip'}
                        className="inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-1.5 py-0.5 rounded-md bg-background-warm text-dark-muted shrink-0"
                      >
                        <MessageCircle size={9}  aria-hidden="true" /> General
                      </span>
                    )}
                    <span title={closedReasonLabel(e) ? `Booking Journey: ${jb.label} - ${closedReasonLabel(e)}` : `Booking Journey: ${jb.label}`} className={`inline-flex items-center gap-1 text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${jb.color}`}>
                      <jb.icon size={12} className="shrink-0" aria-hidden="true" />
                      {jb.label}
                    </span>
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    {followUpStatus(e)?.isDue && (
                      <span title={followUpStatus(e)!.label} className={`inline-flex items-center gap-1 text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${followUpStatus(e)!.color}`}>
                        <CalendarClock size={12} className="shrink-0" aria-hidden="true" />
                      </span>
                    )}
                    {bookingFollowUpStatus(e)?.isDue && (
                      <span title={bookingFollowUpStatus(e)!.label} className={`inline-flex items-center gap-1 text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${bookingFollowUpStatus(e)!.color}`}>
                        <CalendarClock size={12} className="shrink-0" aria-hidden="true" />
                      </span>
                    )}
                    <ChevronDown size={16} className={`text-dark-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </div>
                </div>
                <p className="text-dark-muted text-xs truncate mt-0.5">{e.phone}</p>
                <div className="w-full flex items-center flex-nowrap gap-1.5 mt-1.5 overflow-x-auto no-scrollbar">
                  {can('viewPayments') && paymentFilterKey(e) === 'partial' && paymentBalance(e) != null && (
                    <span className="inline-flex items-center text-2xs font-button font-semibold px-1.5 py-0.5 rounded-md whitespace-nowrap bg-success-bg text-success-fg shrink-0">
                      Due {formatPrice(paymentBalance(e)!)}
                    </span>
                  )}
                  {!can('payments') && <span className={`text-xs rounded-md px-2 py-1 ${paymentStatus(e).color}`}>{paymentStatus(e).label}</span>}
                  {e.group_size && e.group_size > 1 ? (
                    <span
                      title={`${groupLabel(e)} - part of a group booking of ${e.group_size}`}
                      className={`inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap ${clr ? clr.badge : 'bg-background-warm text-dark-muted'}`}
                    >
                      <Users size={9}  aria-hidden="true" /> {groupLabel(e).replace(/^Group /, '')} · {e.group_seq}/{e.group_size}
                    </span>
                  ) : (
                    <span
                      title="Booked individually, not part of a group"
                      className="inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap bg-background-warm text-dark-muted"
                    >
                      <User size={9}  aria-hidden="true" /> Solo
                    </span>
                  )}
                  {e.package_name && (
                    <span
                      title="Trip package this traveler chose"
                      className={`inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 ${
                        isPremiumPackage(e.package_name) ? 'bg-gold/10' : 'bg-primary/10 text-primary'
                      }`}
                    >
                      <span className={isPremiumPackage(e.package_name) ? 'premium-gold-text' : undefined}>{e.package_name}</span>
                    </span>
                  )}
                  {e.has_child_addon && (
                    <span
                      title="A Child Fare add-on has been added to this booking"
                      className="inline-flex items-center gap-0.5 text-2xs font-button font-semibold px-1.5 py-0.5 rounded-md whitespace-nowrap bg-warning-bg text-warning-fg shrink-0"
                    >
                      <Baby size={9} aria-hidden="true" /> Child
                    </span>
                  )}
                </div>
              </button>
              )}
              </div>

              {isOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-background-warm space-y-3">
                  {/* 1. Quick contact — three icon tiles (Call, WhatsApp, Mail), themed to the app.
                      Email only appears when a real address exists. */}
                  {/* Call / WhatsApp / Email tiles always show; one with nothing to use
                      (no phone, no real email) stays as a greyed-out icon. */}
                  {!isSales && (
                  <div className="grid grid-cols-3 gap-2 pt-3">
                    {e.phone ? (
                      <a
                        href={`tel:${e.phone}`}
                        aria-label={`Call ${e.full_name} on ${e.phone}`}
                        title="Call"
                        onClick={ev => ev.stopPropagation()}
                        className="flex items-center justify-center h-10 rounded-md bg-primary/10 text-primary hover:bg-primary hover:text-white active:bg-primary active:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <PhoneIcon size={18} aria-hidden="true" />
                      </a>
                    ) : (
                      <span role="img" aria-label="No phone number" title="No phone number" className="flex items-center justify-center h-10 rounded-md bg-primary/10 text-primary opacity-40 cursor-not-allowed">
                        <PhoneIcon size={18} aria-hidden="true" />
                      </span>
                    )}
                    {e.phone ? (
                      <a
                        href={getWhatsAppLink(e.phone, `Hi ${e.full_name.trim().split(/\s+/)[0]}, following up on your ${e.trip_title ? `${e.trip_title} ` : ''}enquiry with Ulaa - `)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Message ${e.full_name} on WhatsApp`}
                        title="WhatsApp"
                        onClick={ev => ev.stopPropagation()}
                        className="flex items-center justify-center h-10 rounded-md bg-primary/10 text-primary hover:bg-primary hover:text-white active:bg-primary active:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <WhatsAppGlyph size={18} />
                      </a>
                    ) : (
                      <span role="img" aria-label="No WhatsApp number" title="No WhatsApp number" className="flex items-center justify-center h-10 rounded-md bg-primary/10 text-primary opacity-40 cursor-not-allowed">
                        <WhatsAppGlyph size={18} />
                      </span>
                    )}
                    {realEmail(e.email) ? (
                      <a
                        href={`mailto:${realEmail(e.email)}`}
                        aria-label={`Email ${e.full_name} at ${realEmail(e.email)}`}
                        title="Email"
                        onClick={ev => ev.stopPropagation()}
                        className="flex items-center justify-center h-10 rounded-md bg-primary/10 text-primary hover:bg-primary hover:text-white active:bg-primary active:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <EnvelopeSimple size={18} aria-hidden="true" />
                      </a>
                    ) : (
                      <span role="img" aria-label="No email address" title="No email address" className="flex items-center justify-center h-10 rounded-md bg-primary/10 text-primary opacity-40 cursor-not-allowed">
                        <EnvelopeSimple size={18} aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  )}

                  {/* 2. Details — Trip always; Age and Food only when filled in.
                      (Enquired / Source / City were dropped to keep the card short.) */}
                  <div className="divide-y divide-background-warm">
                    {/* Sales: phone and email in the same icon + label style as Age and Food. */}
                    {isSales && (e.phone || realEmail(e.email)) && (
                      <div className="space-y-2 py-3">
                        {e.phone && (
                        <a href={`tel:${e.phone}`} aria-label={`Call ${e.full_name} on ${e.phone}`} className="flex items-center gap-2.5 min-h-[44px] min-w-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary">
                          <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
                            <PhoneIcon size={15} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-dark-muted text-xs">Phone</span>
                            <span className="block text-dark text-sm [overflow-wrap:anywhere]">{e.phone}</span>
                          </span>
                        </a>
                        )}
                        {realEmail(e.email) && (
                        <a href={`mailto:${realEmail(e.email)}`} aria-label={`Email ${e.full_name} at ${realEmail(e.email)}`} className="flex items-center gap-2.5 min-h-[44px] min-w-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary">
                          <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
                            <EnvelopeSimple size={15} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-dark-muted text-xs">Email</span>
                            <span className="block text-dark text-sm [overflow-wrap:anywhere]">{realEmail(e.email)}</span>
                          </span>
                        </a>
                        )}
                      </div>
                    )}
                    {isSales && (
                      <div className="flex flex-wrap items-center gap-1.5 py-2 text-xs text-dark-muted empty:hidden">
                        {(e.package_name || e.has_child_addon) && (
                          <span>{[e.package_name, e.has_child_addon && 'Child add-on'].filter(Boolean).join(' · ')}</span>
                        )}
                        <OwnershipChip id={e.id} show="referral" />
                      </div>
                    )}

                    {!isSales && (
                    <div className="flex items-start gap-2.5 py-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
                        <Briefcase size={15} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-dark-muted text-xs">Trip</p>
                        <p className="text-dark text-sm break-words">
                          {e.trip_id ? e.trip_title : (
                            <span className="text-dark-muted italic">
                              {isGeneralContactMessage(e) ? 'None - Contact Us message' : 'None - logged without a trip'}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    )}

                    {!cancelled && (e.age != null || e.food_preference === 'veg' || e.food_preference === 'non_veg') && (
                      <div className="grid grid-cols-2 gap-x-3 gap-y-3 py-3">
                        {e.age != null && (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
                              <User size={15} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-dark-muted text-xs">Age</p>
                              <p className="text-dark text-sm truncate">{e.age}</p>
                            </div>
                          </div>
                        )}
                        {(e.food_preference === 'veg' || e.food_preference === 'non_veg') && (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
                              <FoodMark type={e.food_preference} size={12} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-dark-muted text-xs">Food</p>
                              <p className={`text-sm truncate ${e.food_preference === 'veg' ? 'text-success-fg font-medium' : 'text-danger-fg font-medium'}`}>
                                {e.food_preference === 'veg' ? 'Veg' : 'Non-veg'}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Payment — amount paid / total + status, with the balance due folded
                      into the same box. Tapping opens the payment modal, except on a
                      brand-new, uncontacted enquiry where it is display-only (Mark
                      Contacted comes first, so the Contact Outcome step can't be bypassed). */}
                  {(() => {
                    const due = can('viewPayments') && !e.cancelled_at && paymentFilterKey(e) === 'partial' ? paymentBalance(e) : null;
                    // Balance due or refund status sits on the label line of this same box,
                    // so the box never gets taller.
                    const refund = can('viewPayments') ? refundStatus(e, true) : null;
                    const note = due != null && due > 0
                      ? { text: `Due ${formatPrice(due)}`, color: 'text-warning-fg' }
                      : refund
                        ? { text: refund.label, color: refund.color.split(' ').find(c => c.startsWith('text-')) ?? 'text-dark-muted' }
                        : null;
                    const body = (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs truncate">
                              <span className="text-dark-muted">Payment</span>
                              {note && <span className={`font-medium ${note.color}`}> · {note.text}</span>}
                            </p>
                            {can('viewPayments') && (<p className="text-dark text-sm font-medium truncate">
                              {formatPrice(e.amount_paid || 0)}{e.total_amount ? ` / ${formatPrice(e.total_amount)}` : ''}
                            </p>)}
                          </div>
                          <span className={`shrink-0 text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${paymentStatus(e).color}`}>
                            {paymentStatus(e).label}
                          </span>
                        </div>
                      </>
                    );
                    return (e.journey_stage === 'new_enquiry' && can('viewPayments')) || (cancelled && !refundPending) ? (
                      <div
                        title={cancelled ? undefined : 'Mark this enquiry Contacted first to record a payment'}
                        className="w-full bg-background-warm/50 rounded-md px-3 py-2.5"
                      >
                        {body}
                      </div>
                    ) : (
                      <button
                        onClick={() => openPayment(e)}
                        className="w-full text-left bg-background-warm/50 hover:bg-background-warm rounded-md px-3 py-2.5 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                      >
                        {body}
                      </button>
                    );
                  })()}

                  {e.message && (
                    <div>
                      <p className="text-dark-muted text-xs">Notes</p>
                      <p className="text-dark text-sm">{e.message}</p>
                    </div>
                  )}

                  {e.booking_id && (
                    <div className="flex items-center justify-between bg-background-warm rounded-md px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-dark-muted text-2xs">Booking ID</p>
                        <p className="text-dark text-xs font-mono truncate">{e.booking_id}</p>
                      </div>
                      {/* Each button's disabled check is scoped to its own
                          action — downloading shouldn't grey out Share or
                          Email on the same row, since each does its own
                          independent payments-ledger fetch. */}
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          onClick={() => handleDownloadInvoice(e)}
                          disabled={invoiceBusy?.id === e.id && invoiceBusy.action === 'download'}
                          title="Download invoice"
                          aria-label="Download invoice"
                          className="inline-flex items-center justify-center p-2 -m-1 text-primary hover:text-primary-dark disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                        >
                          <FileText size={16}  aria-hidden="true" />
                        </button>
                        <button
                          onClick={() => handleShareInvoice(e)}
                          disabled={invoiceBusy?.id === e.id && invoiceBusy.action === 'share'}
                          title="Share invoice"
                          aria-label="Share invoice"
                          className="inline-flex items-center justify-center p-2 -m-1 text-primary hover:text-primary-dark disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                        >
                          <Share2 size={16}  aria-hidden="true" />
                        </button>
                        {realEmail(e.email) && !cancelled && (
                          <button
                            onClick={() => handleSendBookingEmail(e)}
                            disabled={invoiceBusy?.id === e.id && invoiceBusy.action === 'email'}
                            title="Email booking confirmation"
                            aria-label="Email booking confirmation"
                            className="inline-flex items-center justify-center p-2 -m-1 text-primary hover:text-primary-dark disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                          >
                            <EnvelopeSimple size={16}  aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Action row — Follow-up chip (if applicable) +
                      Journey Advance (the one obvious next step for
                      this row, e.g. "Mark Contacted" on a fresh lead)
                      + the primary "View Full CRM" CTA + kebab. Journey
                      Advance used to only live inside the kebab, which
                      buried the single highest-leverage action for a
                      New Enquiry card behind Record Payment/Edit/View/
                      Not Interested/Delete — now it gets the same
                      visible-chip treatment as Set Follow-up, ahead of
                      View Full CRM (a navigation action, not a
                      forward-moving one). Record Payment, Edit Details,
                      View Details, Not Interested, and Delete remain in
                      the kebab so the row doesn't have to fit every
                      possible action inline. Themed to match the
                      "Payment" (outline) / "Add Invoice" (primary)
                      buttons on the enquiry detail page — same Button
                      component, same size, same variants — so the
                      list and detail views feel consistent. */}
                  {/* flex-wrap so a New Enquiry (Follow-up n/a) still
                      fits Mark Contacted + View Full CRM + kebab on one
                      line, while a Contacted lead with both a Follow-up
                      chip and Log Call Outcome showing at once wraps to
                      a second line instead of squeezing four controls
                      into an unreadable row. Kebab stays shrink-0 so it
                      never grows/shrinks with the wrap. */}
                  <div className={`grid gap-2 pt-3 items-center ${menuItems.length > 0 ? 'grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_auto]' : 'grid-cols-2'}`}>
                    {stateItem ? (
                      <Button
                        variant={stateItem.danger ? 'outlineDanger' : 'primary'}
                        size="sm"
                        onClick={stateItem.onClick}
                        disabled={updating === e.id || stateItem.disabled}
                        className="w-full min-w-0 text-xs !gap-1.5 !px-2 whitespace-nowrap"
                      >
                        {stateItem.icon && <stateItem.icon size={14} className="shrink-0" aria-hidden="true" />}
                        <span className="truncate">{stateItem.label}</span>
                      </Button>
                    ) : (
                      <Button variant="primary" size="sm" disabled className="w-full min-w-0 text-xs !gap-1.5 !px-2 whitespace-nowrap">
                        No action
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/admin/enquiries/${e.id}`)}
                      className="w-full min-w-0 text-xs !gap-1.5 !px-2 whitespace-nowrap"
                    >
                      <span className="truncate">View Full CRM</span>
                      <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
                    </Button>
                    {menuItems.length > 0 && (
                      <ActionsMenu sheetTitle={e.full_name} disabled={updating === e.id} items={menuItems} />
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Mobile: same "Showing X–Y of N" + Prev/Next/page-number
          pagination the desktop table gets — previously mobile had
          no way to reach page 2+ at all. Wrapped in its own card so
          it reads as a distinct, easy-to-find control at the end of
          the list rather than bare text. */}
      <MobilePaginationFooter
        rangeStart={enquiriesRangeStart}
        rangeEnd={enquiriesRangeEnd}
        total={totalFiltered}
        itemLabel="enquiries"
        currentPage={enquiriesSafePage}
        totalPages={enquiriesTotalPages}
        onPageChange={setCurrentPage}
      />
    </>
  );
}
