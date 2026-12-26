// Full CRM-style single-enquiry page — everything the Enquiries table's
// row actions and "View Details" popup offer, but with room to actually
// read it all: traveller/trip info, the Booking Journey stepper, a full
// payment/invoice ledger, an Activity Timeline (CRM spec section 14), and
// every mutating action (Payment, Check In, Cancel/Reactivate, Mark
// Completed, Delete). Deliberately still does NOT
// invent a Documents/Communication-History section — there's no backing
// data model for either yet, and this file only shows what's real.
import ListSkeleton from '../../components/ui/ListSkeleton';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  XCircle,
  UserMinus as UserX,
  UserCheck,
  SignIn as LogIn,
  Eye,
  ArrowsClockwise as RefreshCw,
  Trash as Trash2,
  X,
} from '@phosphor-icons/react';
import AdminLayout from '../AdminLayout';
import Button from '../../components/ui/Button';
import type { ActionMenuItem } from '../../components/ui/ActionsMenu';
import { useConfirm } from '../../components/ui/useConfirm';
import { useAlert } from '../../components/ui/useAlert';
import { useToast } from '../../components/ui/useToast';
import LoadErrorState from '../../components/ui/LoadErrorState';
import {
  getEnquiries, getPaymentsForEnquiry, getAllUpcomingTripsAdmin, getActivityLog,
  recordPayment, generatePendingInvoice, addAddonCharge, getUtrWarning,
  markEnquiryCompleted, checkInEnquiry, undoCheckInEnquiry,
  updateEnquiryStatus, cancelEnquiry, uncancelEnquiry, setEnquiryNoShow,
  recordRefund, deleteEnquiry, setEnquiryFollowUp,
  recordContactOutcome,
} from '../../services/api';
import type { ActivityLogEntry, CancellationReason, ClosedReason, Enquiry, Payment, UpcomingTrip } from '../../types/types-index';
import { downloadInvoicePdf, invoiceAsFile } from '../../utils/invoicePdf';
import { invoiceAsOfPayment } from '../../utils/invoiceSnapshot';
import { sendBookingEmail, bookingEmailPreview } from '../../utils/bookingEmail';
import { bookingEmailStatFromLog, logActivity } from '../../services/api/enquiries/activity';
import { supabase } from '../../services/supabase';
import { useOwnership } from './ownership';
import Modal from '../../components/ui/Modal';
import { whatsAppUrl } from '../../utils/formatPhone';
import { formatDate, formatPrice } from '../../utils/utils-index';
import { availablePaymentTypeOptions, getTripPricingForPackage, isNotInterested, canSetFollowUp, canCancelBooking, validatePaymentForm, reconcilePaymentType, computeDiscountedTotal, getOfferDiscount, BACKFILLED_DISCOUNT_REASON, getTripPrice as getTripPriceCommon, getTripChildFareAmount as getTripChildFareAmountCommon } from './AdminEnquiryCommon';
import type { PaymentForm, InvoiceAction } from './AdminEnquiryCommon';
import ContactOutcomeModal from './AdminContactOutcomeModal';
import type { ContactOutcomeResult } from './AdminContactOutcomeModal';
import MarkPaidModal from './AdminMarkPaidModal';
import { useMarkInvoicePaid } from './useMarkInvoicePaid';
import AdminEnquiryHeaderCard from './AdminEnquiryHeaderCard';
import AdminEnquiryNavigator from './AdminEnquiryNavigator';
import { usePermissions } from '../../context/useAuth';
import CustomerSales from '../CustomerSales';
import AdminEnquiryJourneyCard from './AdminEnquiryJourneyCard';
import AdminEnquiryInvoicesCard from './AdminEnquiryInvoicesCard';
import AdminEnquiryTravellerCard from './AdminEnquiryTravellerCard';
import AdminEnquiryActivityTimeline from './AdminEnquiryActivityTimeline';
import AdminEnquiryPaymentModal from './AdminEnquiryPaymentModal';
import { useEditEnquiry } from './useEditEnquiry';
import AdminEnquiryCancelModal from './AdminEnquiryCancelModal';
import AdminEnquiryNotInterestedModal from './AdminEnquiryNotInterestedModal';
import AdminEnquiryFollowUpModal from './AdminEnquiryFollowUpModal';
import { realEmail } from '../../utils/placeholderEmail';
import { pillGroup, pillBtn } from '../../components/ui/pillTabs';
import { useIsDesktop } from '../../hooks/useIsDesktop';

type DetailTabKey = 'journey' | 'payments' | 'activity';

const emptyPaymentForm: PaymentForm = {
  package_type: 'normal', total_amount: '', discount_amount: '', discount_reason: '', amount_paid: '', payment_type: 'advance', status: 'paid', payment_method: '', payment_utr: '', refund_amount: '',
  refund_method: '', refund_utr: '', refund_date: '', refund_notes: '', food_preference: '', notes: '',
};

export default function AdminEnquiryDetail() {
  const { can, isSales } = usePermissions();

  // Sales logins see the same amounts, ledger and timeline as admin; they just can't edit money here (they collect through the referral payment card).
  const canSeePayments = can('viewPayments');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // Desktop keeps the original two-column page; the tabs below are for phones and tablets.
  const isDesktop = useIsDesktop();
  // The Traveller & Trip details are edited in a popup opened from the pencil by the name.
  const [travellerOpen, setTravellerOpen] = useState(false);
  const confirm = useConfirm();
  const alert = useAlert();
  const toast = useToast();

  const [enquiry, setEnquiry] = useState<Enquiry | null>(null);
  // Write access: admin always; a salesperson on the enquiries they handle (the database checks this too).
  const owner = useOwnership(enquiry?.id);
  const canViewPayments = can('payments') || (can('recordPayments') && !!owner?.mine);
  // Sales who haven't taken this enquiry still see Add Payment in the Payment Overview, switched off until they do.
  const paymentTakeNeeded = !canViewPayments && can('recordPayments');
  // Everyone loaded with the page (getEnquiries returns the whole list), kept so the
  // previous / next arrows and the traveller dropdown can switch person without a refetch.
  const [allEnquiries, setAllEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  // Which tab of the details below the header card is open. Kept when switching traveller
  // with the arrows, so an admin can compare the same tab across people.
  const [activeTab, setActiveTab] = useState<DetailTabKey>('journey');
  // While a tab is loading, hold the old height so the scroll position stays put. Released
  // once the content is in, so a short tab is not left with empty space under it.
  const tabPanelRef = useRef<HTMLDivElement>(null);
  const [heldHeight, setHeldHeight] = useState(0);
  useEffect(() => {
    if (!heldHeight) return;
    const timer = window.setTimeout(() => setHeldHeight(0), 1200);
    return () => window.clearTimeout(timer);
  }, [heldHeight]);
  const switchTab = (key: DetailTabKey) => {
    setHeldHeight(tabPanelRef.current?.offsetHeight ?? 0);
    setActiveTab(key);
  };
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [trips, setTrips] = useState<UpcomingTrip[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  // Invoices & Payments list shows the first 3 by default with a "View All
  // Invoices" read-more toggle — see the Invoices & Payments card below.
  const [showAllInvoices, setShowAllInvoices] = useState(false);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [activityLogLoading, setActivityLogLoading] = useState(false);
  // Bumped after every reload / logged action so the Activity Timeline always re-reads the log, even when the enquiry row itself didn't change.
  const [activityTick, setActivityTick] = useState(0);
  const [busyAction, setBusyAction] = useState(false);
  // Which one of the three invoice buttons (Download/Share/Email) is
  // currently in flight — tracked per-action, not a single shared flag, so
  // clicking one doesn't disable the other two.
  const [invoiceBusyAction, setInvoiceBusyAction] = useState<InvoiceAction | null>(null);
  // Which ledger row is being built, when it is a single payment's invoice.
  const [invoiceBusyId, setInvoiceBusyId] = useState<string | null>(null);
  // Read-only "what will actually be sent" preview, opened from the Eye
  // icon next to Email Booking Confirmation — see handlePreviewEmail below.
  // null = closed; otherwise holds the same to/subject/html the real send
  // would use (built via bookingEmailPreview, no network call).
  const [emailPreview, setEmailPreview] = useState<{ to: string; subject: string; html: string } | null>(null);
  // Height (px) the preview iframe is sized to, computed from its actual
  // content in the onLoad handler below — see the Modal at the bottom of
  // this file for why: letting the iframe grow to its real content height
  // (instead of a fixed box with its own internal scrollbar) means the one
  // and only scrollbar the admin sees is the surrounding Modal's own
  // app-scroll-themed one, not a second, unstyled native one nested inside
  // the iframe's separate document (which can't see the app's CSS anyway).
  const [emailPreviewHeight, setEmailPreviewHeight] = useState(400);
  // Light (default) vs a simulated "auto-dark" rendering — the email
  // itself is deliberately one fixed light-mode design (see the doc
  // comment on buildBookingEmailHtml in bookingEmail.ts): a color-scheme
  // meta tag tells *compliant* dark-mode clients (Apple Mail, Outlook.com)
  // to keep showing it in light mode. But some clients — Gmail's Android
  // app among them — ignore that and auto-invert the colors anyway. This
  // toggle exists so an admin can sanity-check that scenario too, not
  // because there's a real second template: "Dark" just applies a CSS
  // invert filter over the same light-mode render as a rough approximation
  // of that auto-invert behavior.
  const [emailPreviewMode, setEmailPreviewMode] = useState<'light' | 'dark'>('light');
  const handleCopyBookingId = async () => {
    if (!enquiry?.booking_id) return;
    try {
      await navigator.clipboard.writeText(enquiry.booking_id);
      toast.success('Booking ID copied.');
    } catch {
      // Clipboard API can fail (e.g. insecure context).
      toast.error("Couldn't copy the Booking ID.");
    }
  };
  // ---- Record Contact Outcome (the New -> Contacted entry point) --------
  // Mirrors AdminEnquiries.tsx's wiring of the same popup — see
  // ContactOutcomeModal.tsx and recordContactOutcome() in services/api.ts.
  const [contactOutcomeOpen, setContactOutcomeOpen] = useState(false);
  const [savingContactOutcome, setSavingContactOutcome] = useState(false);

  const load = () => {
    getEnquiries()
      .then(list => {
        const found = list.find(e => e.id === id) || null;
        setAllEnquiries(list);
        setEnquiry(found);
        setNotFound(!found);
        setLoadError(false);
        setActivityTick(t => t + 1);
      })
      .catch(err => {
        console.error(err);
        setLoadError(true);
        toast.error("Couldn't load this enquiry. Please try again.");
      })
      .finally(() => setLoading(false));
  };

  const retryLoad = () => { setLoadError(false); setLoading(true); load(); };

  useEffect(() => {
    load();
    getAllUpcomingTripsAdmin().then(setTrips).catch(err => {
      console.error(err);
      toast.error("Couldn't load the trips list, so trip names may be missing. Please refresh.");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!enquiry || !canSeePayments) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clearing stale payments immediately on enquiry change, ahead of the async fetch below
      setPayments([]);
      setPaymentsLoading(false);
      return;
    }
    let cancelled = false;
    setPaymentsLoading(true);
    getPaymentsForEnquiry(enquiry.id)
      .then(rows => { if (!cancelled) setPayments(rows); })
      .catch(err => {
        console.error(err);
        if (!cancelled) toast.error("Couldn't load the payments for this enquiry. Please refresh.");
      })
      .finally(() => { if (!cancelled) setPaymentsLoading(false); });
    return () => { cancelled = true; };
  }, [enquiry?.id, canSeePayments]); // eslint-disable-line react-hooks/exhaustive-deps -- only enquiry.id is read; re-fetching on every enquiry reference change (e.g. every load() call) would refetch unnecessarily

  // Activity Timeline (CRM spec section 14) — re-fetched every time `load()`
  // sets a fresh `enquiry` object, same trigger as the payments effect
  // above, so any action taken on this page (which all call load()
  // afterward) picks up its own just-written log entry without a manual
  // refresh.
  useEffect(() => {
    if (!enquiry) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clearing stale activity log immediately on enquiry change, ahead of the async fetch below
      setActivityLog([]);
      return;
    }
    let cancelled = false;
    setActivityLogLoading(true);
    getActivityLog(enquiry.id)
      .then(rows => { if (!cancelled) setActivityLog(rows); })
      .catch(err => {
        console.error(err);
        if (!cancelled) toast.error("Couldn't load the activity timeline. Please refresh.");
      })
      .finally(() => { if (!cancelled) setActivityLogLoading(false); });
    return () => { cancelled = true; };
  }, [enquiry?.id, enquiry?.updated_at, activityTick]); // eslint-disable-line react-hooks/exhaustive-deps -- only enquiry.id/updated_at are read; re-fetching on every enquiry reference change would refetch unnecessarily

  // Live: a payment, status change, follow-up or note made by anyone else
  // (another admin, a salesperson, the customer) shows up here without a refresh.
  // Quiet re-read: no spinner, no error toast.
  useLiveRefresh(
    ['enquiries', 'payments', 'activity_log', 'upcoming_trips', 'referrals'],
    async () => {
      const [list, tripList] = await Promise.all([getEnquiries(), getAllUpcomingTripsAdmin()]);
      const found = list.find(e => e.id === id) || null;
      setTrips(tripList);
      setAllEnquiries(list);
      setEnquiry(found);
      setNotFound(!found);
      if (!found) return;
      const [rows, log] = await Promise.all([
        canSeePayments ? getPaymentsForEnquiry(found.id) : Promise.resolve(null),
        getActivityLog(found.id),
      ]);
      if (rows) setPayments(rows);
      setActivityLog(log);
    },
    { enabled: !loading && !loadError },
  );

  // Fixed lookup for a specific package (used once the admin has picked
  // Early Bird / Normal explicitly in the Track Payment modal).
  const getTripPrice = (tripId: string | undefined, packageType: Enquiry['package_type'], tripPackageId?: string | null): number | undefined =>
    getTripPriceCommon(trips, tripId, packageType, tripPackageId);
  // This trip's configured Child Fare Amount — see AdminEnquiries.tsx's
  // identical helper for why PaymentFormFields needs it.
  const getTripChildFareAmount = (tripId: string | undefined): number | undefined =>
    getTripChildFareAmountCommon(trips, tripId);

  // Which price applies to this enquiry's trip for whichever package is
  // set on the enquiry itself (Traveller & Trip → Package) — not just
  // whichever price happens to be live on the trip right now, so editing
  // Package to Normal (say) shows the Normal price here immediately, even
  // while the trip's early-bird window is still technically open.
  const activePricing = enquiry ? getTripPricingForPackage(trips.find(t => t.id === enquiry.trip_id), enquiry.package_type, enquiry.package_id) : null;

  // ---- Track Payment modal --------------------------------------------
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState<PaymentForm>(emptyPaymentForm);
  const [savingPayment, setSavingPayment] = useState(false);
  // Live, field-level errors for the Track Payment modal below — recomputed
  // every render so a bad amount, a missing payment method, etc. show up
  // the moment it's entered/selected, instead of only surfacing behind an
  // alert() after Save. Same shared validator the now-retired AdminPaymentModal used to.
  const paymentErrors = (paymentOpen || (enquiry && !enquiry.booking_id))
    ? validatePaymentForm(paymentForm, enquiry?.amount_paid || 0)
    : {};
  const hasPaymentErrors = Object.keys(paymentErrors).length > 0;
  const [togglingNoShow, setTogglingNoShow] = useState(false);

  // 'Balance' is only offered while something is actually still owed, and
  // 'Advance'/'Full Payment' only for the very first money in on a booking
  // — if the admin picks one of these and the form then stops qualifying
  // (total/discount edited, or a payment lands and this modal reopens
  // later), drop back to 'Installment' rather than leaving an invalid type
  // selected. See outstandingBalance/availablePaymentTypeOptions in
  // AdminEnquiryCommon.
  useEffect(() => {
    if (!enquiry) return;
    const alreadyPaid = enquiry.amount_paid || 0;
    const options = availablePaymentTypeOptions(paymentForm, alreadyPaid);
    const stillValid = options.some(o => o.value === paymentForm.payment_type);
    if (!stillValid && options.length > 0) {
      // Fall back to whatever IS still on offer — 'Installment' itself is
      // excluded once the booking is fully paid (see
      // availablePaymentTypeOptions), so hardcoding it here would just
      // reintroduce the invalid selection this effect exists to correct.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- self-correcting a form field once it stops satisfying an invariant, guarded so it only fires on the actual violating transition
      setPaymentForm(f => ({ ...f, payment_type: options[0].value }));
    }
  }, [enquiry, paymentForm]);

  const buildNewPaymentForm = (): PaymentForm | null => {
    if (!enquiry) return null;
    // If the enquiry already has a package/total_amount on record, keep it
    // — an admin's already-tracked payment shouldn't silently jump to a
    // different price just because the early-bird window has since closed.
    // Only a brand-new payment (nothing recorded yet) auto-picks whichever
    // package is set on the enquiry (package_type always has a value —
    // 'normal' by default).
    const packageType = enquiry.package_type;
    const listPriceNow = enquiry.trip_id ? getTripPrice(enquiry.trip_id, packageType, enquiry.package_id) : undefined;
    const suggested = enquiry.total_amount ?? listPriceNow ?? activePricing?.amount;
    // The enquiry can carry an already-recorded total with nothing in
    // discount_amount to explain why it's under today's list price — e.g.
    // a total set by the public website form, or a list price that's
    // since changed. Rather than showing that gap as an unexplained
    // mismatch, imply the discount that would reconcile them, so List
    // Price − Discount = Total Amount actually holds. Only kicks in when
    // nothing's already recorded in discount_amount — a real discount on
    // file always wins.
    const impliedDiscount = enquiry.trip_id && !enquiry.discount_amount && listPriceNow != null && enquiry.total_amount != null && listPriceNow > enquiry.total_amount
      ? listPriceNow - enquiry.total_amount
      : undefined;
    // Booked during a special offer: the offer's name is the reason.
    const offer = getOfferDiscount(trips, enquiry);
    const savedReason = enquiry.discount_reason === BACKFILLED_DISCOUNT_REASON ? '' : enquiry.discount_reason;
    return {
      package_type: packageType,
      total_amount: suggested ?? '',
      discount_amount: enquiry.discount_amount || impliedDiscount || '',
      discount_reason: savedReason || offer?.reason || (impliedDiscount || enquiry.discount_reason ? BACKFILLED_DISCOUNT_REASON : ''),
      // Blank, not enquiry.amount_paid — same reasoning as AdminEnquiries'
      // openPayment: this field is this-payment's-own-amount now, matching
      // Generate Invoice, not a running total to edit down to.
      amount_paid: '',
      // 'Advance' only makes sense as the very first money in — once
      // anything's already been paid, default to 'Installment' instead
      // (matches availablePaymentTypeOptions, which drops 'Advance'/'Full
      // Payment' from the dropdown the moment amount_paid > 0).
      payment_type: (enquiry.amount_paid || 0) > 0 ? 'installment' as const : 'advance' as const,
      status: 'paid' as const,
      payment_method: '',
      payment_utr: '',
      refund_amount: enquiry.is_no_show ? 0 : enquiry.refund_amount ?? 0,
      refund_method: '',
      refund_utr: '',
      refund_date: '',
      refund_notes: '',
      food_preference: enquiry.food_preference === 'veg' || enquiry.food_preference === 'non_veg' ? enquiry.food_preference : '',
      notes: '',
    };
  };

  // Prefills paymentForm for a *new* payment — same suggested price/
  // package/food-preference logic either way, just two different triggers:
  // clicking "Payment" once a booking already exists (modal), or landing
  // on a brand-new enquiry with no booking yet (inline form below, filled
  // in automatically since there's nothing to preserve yet).
  const openPayment = () => {
    const built = buildNewPaymentForm();
    if (!built) return;
    setPaymentForm(built);
    setPaymentOpen(true);
  };

  // Prefill the inline "No Payment Yet" form once per enquiry — keyed on
  // id/booking_id only (not the whole enquiry object) so an unrelated
  // refresh (e.g. saving a Traveller & Trip edit) doesn't wipe out amounts
  // the admin has already started typing into this form.
  useEffect(() => {
    if (enquiry && !enquiry.booking_id) {
      const built = buildNewPaymentForm();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- prefilling a form the moment its enquiry (or booking state) becomes known, not reacting to a state change; same pattern as the payment_type correction effect above
      if (built) setPaymentForm(built);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deliberately re-runs only when the enquiry identity or its booking state changes, not on every field edit elsewhere on the page
  }, [enquiry?.id, enquiry?.booking_id]);

  // Food Preference/Package are no longer their own editable fields on the
  // "No Payment Yet" form (that duplicated Traveller & Trip, which already
  // covers them) — so once a booking doesn't exist yet, keep just these two
  // (plus the price they imply) synced to whatever's saved on the enquiry,
  // same way the full prefill above does for a brand-new form. Narrowed to
  // only these fields, same reasoning as that effect, so an admin's
  // already-typed amount survives an unrelated Traveller & Trip save.
  useEffect(() => {
    if (!enquiry || enquiry.booking_id) return;
    const nextFoodPreference = enquiry.food_preference === 'veg' || enquiry.food_preference === 'non_veg' ? enquiry.food_preference : '';
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing two fields (and the price they imply) to their source of truth on the enquiry, not reacting to this form's own edits
    setPaymentForm(f => {
      if (f.package_type === enquiry.package_type && f.food_preference === nextFoodPreference) return f;
      const suggested = getTripPrice(enquiry.trip_id, enquiry.package_type, enquiry.package_id);
      return {
        ...f,
        package_type: enquiry.package_type,
        food_preference: nextFoodPreference,
        total_amount: enquiry.trip_id ? (computeDiscountedTotal(suggested, f.discount_amount) ?? f.total_amount) : f.total_amount,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- getTripPrice is derived fresh from `trips` every render; keying on `enquiry` alone (not trips) avoids re-syncing on unrelated trip-list refreshes
  }, [enquiry]);


  // ---- Edit Details modal (fixing wrong name/contact/trip) --------------
  // Shared with the Enquiries list page — see useEditEnquiry for why the
  // state/save logic lives there instead of being duplicated here. `load()`
  // (below) refetches by id and calls setEnquiry, so it doubles as this
  // hook's post-save refresh.
  const {
    editTarget, setEditTarget, editForm, setEditForm, editTouched, setEditTouched,
    savingEdit, openEdit, handleSaveEdit,
  } = useEditEnquiry({ trips, load, getTripPrice });

  // ---- Not Interested / Reopen (this is just a query, not a booking) ----
  // Distinct from Cancel Booking, which is for a booking that had money on
  // it. This only applies before anything's been paid — closing out a lead
  // that went nowhere. See isNotInterested()'s comment in AdminEnquiryCommon.tsx
  // for why 'closed' status alone is ambiguous without this.
  const [busyStatus, setBusyStatus] = useState(false);
  // Opens the reason-picker modal below instead of closing immediately —
  // capturing *why* a lead didn't convert (see CLOSED_REASON_OPTIONS) is
  // what makes the "35 closed before booking" number in reporting
  // actionable instead of a dead end.
  const [notInterestedOpen, setNotInterestedOpen] = useState(false);
  const [closedReason, setClosedReason] = useState<ClosedReason>('no_response');
  const handleMarkNotInterested = () => {
    if (!enquiry) return;
    setClosedReason('no_response');
    setNotInterestedOpen(true);
  };
  const handleConfirmNotInterested = async () => {
    if (!enquiry) return;
    setBusyStatus(true);
    try {
      await updateEnquiryStatus(enquiry.id, 'closed', closedReason);
      setNotInterestedOpen(false);
      load();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update status.');
    } finally {
      setBusyStatus(false);
    }
  };

  const handleReopenEnquiry = async () => {
    if (!enquiry) return;
    setBusyStatus(true);
    try {
      await updateEnquiryStatus(enquiry.id, 'contacted');
      load();
    } catch (err) {
      console.error(err);
      toast.error('Failed to reopen enquiry.');
    } finally {
      setBusyStatus(false);
    }
  };

  // ---- Follow-up reminder (still warm, not ready to close either way) ----
  // Same shape as Not Interested above (target-less here since this page is
  // already scoped to one enquiry) but writes just follow_up_at via
  // setEnquiryFollowUp — never touches status/journey_stage. See
  // canSetFollowUp/followUpStatus in AdminEnquiryCommon.tsx.
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpTime, setFollowUpTime] = useState('');
  const [busyFollowUp, setBusyFollowUp] = useState(false);
  const handleOpenFollowUp = () => {
    if (!enquiry) return;
    setFollowUpDate(enquiry.follow_up_at || '');
    setFollowUpTime(enquiry.follow_up_time || '');
    setFollowUpOpen(true);
  };
  const handleSaveFollowUp = async () => {
    if (!enquiry || !followUpDate) return;
    setBusyFollowUp(true);
    try {
      await setEnquiryFollowUp(enquiry.id, followUpDate, followUpTime || null);
      setFollowUpOpen(false);
      load();
    } catch (err) {
      console.error(err);
      toast.error('Failed to set follow-up date.');
    } finally {
      setBusyFollowUp(false);
    }
  };
  const handleClearFollowUp = async () => {
    if (!enquiry) return;
    setBusyFollowUp(true);
    try {
      await setEnquiryFollowUp(enquiry.id, null);
      load();
    } catch (err) {
      console.error(err);
      toast.error('Failed to clear follow-up date.');
    } finally {
      setBusyFollowUp(false);
    }
  };

  // Add-on and Pending both raise their own invoice row via the same
  // services/api.ts functions the old standalone "Add Invoice" flow used
  // (addAddonCharge / generatePendingInvoice) rather than moving amount_paid
  // through recordPayment's running-total math — see useEnquiryPayment.ts's
  // handleSavePayment for the same branching, kept for the pre-navigation
  // list-view state sync.
  const handleSavePayment = async () => {
    if (!enquiry) return;
    const totalAmount = paymentForm.total_amount === '' ? null : Number(paymentForm.total_amount);
    const thisPayment = paymentForm.amount_paid === '' ? 0 : Number(paymentForm.amount_paid);
    const isExtraCharge = paymentForm.payment_type === 'addon';
    const isPending = paymentForm.status === 'pending';
    const newRunningTotal = (enquiry.amount_paid || 0) + thisPayment;
    const refundAmount = paymentForm.refund_amount === '' ? 0 : Number(paymentForm.refund_amount);
    const discountAmount = paymentForm.discount_amount === '' ? 0 : Number(paymentForm.discount_amount);
    // The modal already shows every one of these live, field-by-field, and
    // disables Save while any are present — this is just the defense-in-
    // depth gate in case Save is reached some other way. Same shared
    // validator as AdminEnquiries.tsx, so the rules can't drift between
    // "what the admin sees live" and "what actually blocks the save".
    const formErrors = validatePaymentForm(paymentForm, enquiry.amount_paid || 0);
    const firstError = Object.values(formErrors)[0];
    if (firstError) {
      alert(firstError);
      return;
    }
      // A UTR already on a booking is only a warning (one person can pay for
      // several travellers): the admin decides whether to carry on.
      if (!isPending && thisPayment > 0 && paymentForm.payment_utr) {
        const utrWarning = await getUtrWarning(paymentForm.payment_utr, { currentEnquiryId: enquiry.id });
        if (utrWarning && !(await confirm({ title: 'UTR already used', message: utrWarning, confirmLabel: 'Confirm', variant: 'default' }))) return;
      }
    try {
      setSavingPayment(true);
      let updated = enquiry;

      // Final label from what this payment actually does — same rule as the
      // live switch in PaymentFormFields, re-applied so the saved row can
      // never disagree with the amounts.
      const savedType = reconcilePaymentType(
        paymentForm.payment_type,
        thisPayment,
        totalAmount,
        enquiry.amount_paid || 0,
      ) as 'full_payment' | 'advance' | 'balance' | 'installment';

      if (isExtraCharge) {
        updated = await recordPayment(enquiry, {
          amount_paid: enquiry.amount_paid || 0,
          package_type: paymentForm.package_type,
          discount_amount: discountAmount,
          discount_reason: paymentForm.discount_reason || null,
          food_preference: paymentForm.food_preference || null,
        });
        updated = await addAddonCharge(updated, thisPayment, {
          collectedNow: !isPending,
          payment_method: paymentForm.payment_method || undefined,
          utr_number: paymentForm.payment_utr || undefined,
          notes: paymentForm.notes.trim() || undefined,
          // Drives the Child Fare badge in the Enquiries list/detail —
          // matches the exact preset text the Child Fare chip in
          // PaymentFormFields fills in, so an admin manually typing
          // something else here doesn't get flagged as one.
          markAsChildAddon: paymentForm.notes.trim() === 'Child fare',
        });
      } else if (isPending) {
        updated = await recordPayment(enquiry, {
          amount_paid: enquiry.amount_paid || 0,
          total_amount: totalAmount,
          package_type: paymentForm.package_type,
          discount_amount: discountAmount,
          discount_reason: paymentForm.discount_reason || null,
          food_preference: paymentForm.food_preference || null,
        });
        if (thisPayment > 0) {
          // Not addon in this branch (handled above), so this is
          // always one of the four types generatePendingInvoice accepts.
          await generatePendingInvoice(enquiry.id, savedType, thisPayment, paymentForm.notes.trim() || undefined);
        }
      } else {
        updated = await recordPayment(enquiry, {
          amount_paid: newRunningTotal,
          total_amount: totalAmount,
          package_type: paymentForm.package_type,
          discount_amount: discountAmount,
          discount_reason: paymentForm.discount_reason || null,
          food_preference: paymentForm.food_preference || null,
          payment_method: paymentForm.payment_method || undefined,
          utr_number: paymentForm.payment_utr || undefined,
          notes: paymentForm.notes.trim() || undefined,
          // Not addon in this branch (handled above), so this is
          // always one of the four types recordPayment's override accepts.
          type: thisPayment > 0 ? (savedType) : undefined,
        });
      }

      if (enquiry.cancelled_at) {
        updated = await recordRefund(updated, refundAmount, {
          payment_method: paymentForm.refund_method || undefined,
          utr_number: paymentForm.refund_utr || undefined,
          notes: paymentForm.refund_notes || undefined,
          paid_at: paymentForm.refund_date || undefined,
        });
      }

      setEnquiry(updated);
      setPaymentOpen(false);
      getPaymentsForEnquiry(enquiry.id).then(setPayments).catch(err => {
        console.error(err);
        toast.error('Payment saved, but the payment list could not be refreshed. Please reload the page.');
      });
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Failed to save payment details.');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleToggleNoShow = async (isNoShow: boolean) => {
    if (!enquiry) return;
    setTogglingNoShow(true);
    try {
      const updated = await setEnquiryNoShow(enquiry, isNoShow);
      setEnquiry(updated);
      if (isNoShow) setPaymentForm(f => ({ ...f, refund_amount: 0 }));
    } catch (err) {
      console.error(err);
      toast.error('Failed to update no-show status.');
    } finally {
      setTogglingNoShow(false);
    }
  };

  // ---- Mark Invoice Paid -------------------------------------------------
  // Shared with the Enquiries list page — see useMarkInvoicePaid for why
  // the state/save logic lives there instead of being duplicated here.
  const markPaid = useMarkInvoicePaid(updatedPayment => {
    setPayments(prev => prev.map(p => (p.id === updatedPayment.id ? updatedPayment : p)));
    setEnquiry(prev => {
      if (!prev) return prev;
      const isRefund = updatedPayment.payment_type === 'refund';
      return { ...prev, amount_paid: (prev.amount_paid || 0) + (isRefund ? 0 : updatedPayment.amount) };
    });
    load();
  });

  // ---- Cancel / reactivate modal ----------------------------------------
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelCharges, setCancelCharges] = useState<number | ''>('');
  const [cancelIsNoShow, setCancelIsNoShow] = useState(false);
  const [cancelReason, setCancelReason] = useState<CancellationReason | ''>('');
  const [cancelNotes, setCancelNotes] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const handleCancelToggle = () => {
    if (!enquiry) return;
    if (enquiry.cancelled_at) {
      handleReactivate();
    } else {
      setCancelCharges('');
      setCancelIsNoShow(false);
      setCancelReason('');
      setCancelNotes('');
      setCancelOpen(true);
    }
  };

  const handleConfirmCancel = async () => {
    if (!enquiry) return;
    setCancelling(true);
    try {
      const charges = cancelCharges === '' ? undefined : Number(cancelCharges);
      const updated = await cancelEnquiry(enquiry, charges, cancelIsNoShow, cancelReason || undefined, cancelNotes);
      setEnquiry(updated);
      setCancelOpen(false);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Failed to cancel booking.');
    } finally {
      setCancelling(false);
    }
  };

  const handleReactivate = async () => {
    if (!enquiry) return;
    setBusyAction(true);
    try {
      const updated = await uncancelEnquiry(enquiry);
      setEnquiry(updated);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Failed to reactivate booking.');
    } finally {
      setBusyAction(false);
    }
  };

  // ---- Journey actions ----------------------------------------------------
  const handleCheckIn = async () => {
    if (!enquiry) return;
    setBusyAction(true);
    try {
      setEnquiry(await checkInEnquiry(enquiry));
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Failed to check in.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleUndoCheckIn = async () => {
    if (!enquiry) return;
    setBusyAction(true);
    try {
      setEnquiry(await undoCheckInEnquiry(enquiry.id));
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Failed to undo check-in.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleMarkCompleted = async () => {
    if (!enquiry) return;
    const pendingAmount = Math.max(0, (enquiry.total_amount || 0) - (enquiry.amount_paid || 0));
    if (pendingAmount > 0) {
      const ok = await confirm({
        title: 'Complete with balance pending?',
        message: `${formatPrice(pendingAmount)} is still unpaid on this booking. Completing it now won't cancel that balance - make sure it's still being chased separately.`,
        confirmLabel: 'Confirm',
        variant: 'danger',
      });
      if (!ok) return;
    }
    setBusyAction(true);
    try {
      setEnquiry(await markEnquiryCompleted(enquiry.id));
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Failed to mark trip completed.');
    } finally {
      setBusyAction(false);
    }
  };

  // Single entry point for the "Advance" button — mirrors AdminEnquiries'
  // handleAdvance, dispatching to whichever manual action nextManualAction
  // says is next for this booking.
  const handleAdvance = async () => {
    if (!enquiry) return;
    switch (enquiry.journey_stage) {
      case 'new_enquiry':
      case 'contacted':
        return setContactOutcomeOpen(true);
      case 'fully_paid':
        return handleCheckIn();
      case 'checked_in':
        return handleMarkCompleted();
      default:
        return;
    }
  };

  // Save handler for the Contact Outcome popup above — see
  // AdminEnquiries.tsx's identical handleSaveContactOutcome.
  const handleSaveContactOutcome = async (result: ContactOutcomeResult) => {
    if (!enquiry) return;
    setSavingContactOutcome(true);
    try {
      const updated = await recordContactOutcome(enquiry.id, {
        outcome: result.outcome,
        notes: result.notes,
        followUpAt: result.followUpAt || null,
        followUpTime: result.followUpTime || null,
        closedReason: result.closedReason,
      });
      setEnquiry(updated);
      setContactOutcomeOpen(false);
      // Interested is the one outcome that moves towards a booking — open
      // Track Payment right away so the admin can record the advance in
      // one flow, same as the old auto-open-on-Contacted behaviour.
      if (canViewPayments && result.outcome === 'interested') {
        openPayment();
      }
    } catch (err) {
      console.error(err);
      const reason = err instanceof Error ? err.message.trim() : '';
      toast.error(reason ? `Failed to record contact outcome: ${reason}` : 'Failed to record contact outcome.');
    } finally {
      setSavingContactOutcome(false);
    }
  };

  // ---- Invoice PDF actions -----------------------------------------------
  // Admins read the payments table directly; a salesperson can't, so they get the
  // same figures from the customer_account function the "Referral & payment" card uses.
  const loadInvoiceData = async (): Promise<{ customer: Enquiry; rows: Payment[] }> => {
    if (!enquiry) throw new Error('No enquiry');
    if (canSeePayments) return { customer: enquiry, rows: await getPaymentsForEnquiry(enquiry.id) };
    const { data, error } = await supabase.rpc('customer_account', { p_id: enquiry.id });
    if (error || !data) throw new Error(error?.message || 'Account unavailable');
    return { customer: { ...enquiry, ...data } as Enquiry, rows: (data.payments || []) as Payment[] };
  };
  // Every invoice action lands on the Activity Timeline (the database adds who did it).
  const logInvoiceActivity = async (action: string, details?: string) => {
    if (!enquiry) return;
    await logActivity(enquiry.id, action, details || enquiry.booking_id || null);
    setActivityTick(t => t + 1);
  };

  // No paymentId = the whole booking; with one = the invoice for that payment.
  const invoiceFor = async (paymentId?: string) => {
    const data = await loadInvoiceData();
    if (!paymentId) return { customer: data.customer, rows: data.rows, payment: undefined };
    const snapshot = invoiceAsOfPayment(data.customer, data.rows, paymentId);
    return { customer: snapshot.enquiry, rows: snapshot.payments, payment: data.rows.find(p => p.id === paymentId) };
  };

  const downloadInvoice = async (paymentId?: string) => {
    if (!enquiry) return;
    setInvoiceBusyAction('download');
    setInvoiceBusyId(paymentId ?? null);
    try {
      const { customer, rows, payment } = await invoiceFor(paymentId);
      await downloadInvoicePdf(customer, rows, undefined, payment?.invoice_number);
      await logInvoiceActivity('Invoice downloaded', payment?.invoice_number || undefined);
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate invoice.');
    } finally {
      setInvoiceBusyAction(null);
      setInvoiceBusyId(null);
    }
  };

  const shareInvoice = async (paymentId?: string) => {
    if (!enquiry) return;
    setInvoiceBusyAction('share');
    setInvoiceBusyId(paymentId ?? null);
    try {
      const { customer, rows, payment } = await invoiceFor(paymentId);
      const file = await invoiceAsFile(customer, rows, payment?.invoice_number);
      const ref = payment?.invoice_number || enquiry.booking_id || '';
      const canShareFile = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
      if (canShareFile) {
        await navigator.share({
          files: [file],
          title: `Ulaa Invoice - ${ref}`,
          text: `Invoice ${payment?.invoice_number ? `${payment.invoice_number} ` : ''}for booking ${enquiry.booking_id || ''} (${enquiry.trip_title || 'Ulaa trip'})`,
        });
        await logInvoiceActivity('Invoice shared', `${ref} · via share sheet`);
      } else {
        await downloadInvoicePdf(customer, rows, undefined, payment?.invoice_number);
        const text = encodeURIComponent(
          `Hi ${enquiry.full_name}, here's your Ulaa booking summary:\n` +
          `Booking ID: ${enquiry.booking_id || '-'}\n` +
          (payment?.invoice_number ? `Invoice: ${payment.invoice_number}\n` : '') +
          `Trip: ${enquiry.trip_title || '-'}\n` +
          `Amount paid: ${formatPrice(customer.amount_paid || 0)}${customer.total_amount ? ` of ${formatPrice(customer.total_amount)}` : ''}\n` +
          `The invoice PDF has been downloaded - please attach it to this chat.`
        );
        window.open(whatsAppUrl(enquiry.phone, text), '_blank', 'noopener,noreferrer');
        await logInvoiceActivity('Invoice shared', `${ref} · via WhatsApp`);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.error(err);
      toast.error('Failed to share invoice.');
    } finally {
      setInvoiceBusyAction(null);
      setInvoiceBusyId(null);
    }
  };

  // The header buttons always act on the whole booking.
  const handleDownloadInvoice = () => downloadInvoice();
  const handleShareInvoice = () => shareInvoice();

  // Actually sends the booking confirmation — see
  // src/utils/bookingEmail.ts / supabase/functions/send-booking-email for
  // how this goes out for real via Resend, with the invoice attached and
  // no manual step for the admin.
  const handleSendBookingEmail = async () => {
    if (!enquiry) return;
    setInvoiceBusyAction('email');
    try {
      const prev = bookingEmailStatFromLog(activityLog);
      if (prev) {
        const again = await confirm({
          title: 'Send again?',
          message: `This booking email was already sent ${prev.count} time${prev.count === 1 ? '' : 's'} (last on ${formatDate(prev.lastSentAt, { day: 'numeric', month: 'short', year: 'numeric' })}). Send it again?`,
          confirmLabel: 'Send again',
          variant: 'default',
        });
        if (!again) return;
      }
      const rows = await getPaymentsForEnquiry(enquiry.id);
      await sendBookingEmail(enquiry, rows);
      // Pull in the entry that send just wrote so the badge updates at once.
      getActivityLog(enquiry.id).then(setActivityLog).catch(err => console.error(err));
      toast.success('Booking confirmation email sent.');
    } catch (err) {
      console.error(err);
      toast.error(`Failed to send booking email.${err instanceof Error && err.message ? `\n\n${err.message}` : ''}`);
    } finally {
      setInvoiceBusyAction(null);
    }
  };

  // Builds the same to/subject/html handleSendBookingEmail would send and
  // shows it in a read-only modal — nothing goes out over the network.
  const handlePreviewEmail = async () => {
    if (!enquiry) return;
    try {
      const rows = await getPaymentsForEnquiry(enquiry.id);
      setEmailPreviewHeight(400);
      setEmailPreviewMode('light');
      setEmailPreview(bookingEmailPreview(enquiry, rows));
    } catch (err) {
      console.error(err);
      toast.error('Failed to build email preview.');
    }
  };

  const handleDelete = async () => {
    if (!enquiry) return;
    const ok = await confirm({
      title: 'Delete this enquiry?',
      message: 'This permanently removes the enquiry and its payment history. This cannot be undone.',
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    setBusyAction(true);
    try {
      await deleteEnquiry(enquiry);
      navigate('/admin/enquiries');
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete enquiry.');
      setBusyAction(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout title="Enquiry Details" scrollRestorationReady={false}>
        <ListSkeleton rows={4} />
      </AdminLayout>
    );
  }

  if (loadError && !enquiry) {
    return (
      <AdminLayout title="Enquiry Details" scrollRestorationReady>
        <div className="p-6 space-y-3">
          <LoadErrorState what="this enquiry" onRetry={retryLoad} />
          <Button variant="outline" size="sm" onClick={() => navigate('/admin/enquiries')}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to Enquiries
          </Button>
        </div>
      </AdminLayout>
    );
  }

  if (notFound || !enquiry) {
    return (
      <AdminLayout title="Enquiry Details" scrollRestorationReady>
        <div className="p-6 space-y-3">
          <p className="text-dark-muted text-sm">This enquiry couldn't be found - it may have been deleted.</p>
          <Button variant="primary" size="sm" onClick={() => navigate('/admin/enquiries')}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to Enquiries
          </Button>
        </div>
      </AdminLayout>
    );
  }

  const isGeneralContactMessage = !enquiry.trip_id && enquiry.source === 'website';

  // Previous / next arrow and the traveller dropdown. Shows the chosen person straight
  // away from the list already loaded (clearing the old person's payments and timeline
  // so they never flash under the new name), then the [id] effect re-reads it fresh.
  const handleSelectEnquiry = (target: Enquiry) => {
    setEnquiry(target);
    setPayments([]);
    setActivityLog([]);
    setShowAllInvoices(false);
    navigate('/admin/enquiries/' + target.id);
  };

  const rowActions: ActionMenuItem[] = [];
  // "Reopen" only makes sense before any money's changed hands — once
  // there's a booking_id or a payment on record, closing the lead out is a
  // Cancel Booking decision instead (different consequences: refunds, seat
  // release, etc). "Not Interested (Close Query)" itself is intentionally
  // NOT duplicated in here — whenever it'd be eligible (canMarkNotInterested),
  // it's already shown as its own button next to this menu, so repeating it
  // here would just be the same action twice.
  if (!enquiry.cancelled_at && !enquiry.booking_id && (enquiry.amount_paid || 0) <= 0 && isNotInterested(enquiry)) {
    rowActions.push({ label: 'Reopen Enquiry', icon: RefreshCw, onClick: handleReopenEnquiry });
  }
  // Setting/editing the follow-up date is intentionally NOT duplicated here
  // — the header card already has a dedicated "Set Follow-up" chip (and,
  // once a date is set, that same chip becomes the clickable follow-up
  // badge) that does exactly that. Only Clear Follow-up stays in this menu,
  // since there's no other way to reach it. Mirrors the same rule already
  // applied to the enquiries table's row-actions menu (see useRowActions.ts).
  if (canSetFollowUp(enquiry) && enquiry.follow_up_at) {
    rowActions.push({ label: 'Clear Follow-up', icon: X, onClick: handleClearFollowUp });
  }
  // Download Invoice / Share Invoice used to live only in this menu — now
  // shown as their own icon buttons next to Set Follow-up in
  // AdminEnquiryHeaderCard (see onDownloadInvoice/onShareInvoice below),
  // so they're intentionally not duplicated here.
  // WhatsApp/Call are deliberately NOT in this menu — they're already one
  // tap away via the round quick-link icons under Email/Phone below, so
  // listing them again here would just be the same actions twice.
  // Mark/Undo No Show — gated the same way setEnquiryNoShow() is
  // server-side (spec section 18's No Show Rules): only offered on an
  // active, Fully Paid booking whose Attendance hasn't started yet (not
  // checked in), and only once the trip date has actually arrived. Undo
  // No Show has no such gate — it's a correction path.
  // Sales logins keep only the lead-handling items above: no-show, check-in,
  // cancel and delete are admin-only (the database refuses them too).
  if (!can('cancelBookings')) {
    // nothing more for sales
  } else if (enquiry.is_no_show) {
    rowActions.push({ label: 'Undo No Show', icon: UserCheck, onClick: () => handleToggleNoShow(false) });
  } else if (
    !enquiry.cancelled_at && enquiry.journey_stage === 'fully_paid' && !enquiry.checked_in_at
    && (!enquiry.departure_date || new Date(enquiry.departure_date) <= new Date())
  ) {
    rowActions.push({ label: 'Mark No Show', icon: UserX, onClick: () => handleToggleNoShow(true) });
  }
  if (can('lifecycle') && enquiry.journey_stage === 'checked_in') {
    rowActions.push({ label: 'Undo Check In', icon: LogIn, onClick: handleUndoCheckIn });
  }
  // A Completed booking can't be cancelled, and neither can one that's
  // already checked in (spec section 18: "Checked In ... Not Allowed:
  // Cancel Booking" — undo the check-in first), nor a lead that hasn't
  // agreed to book yet ("New"/"Contacted": "Not Allowed: Cancel Booking" —
  // see canCancelBooking() in AdminEnquiryCommon.tsx) — see cancelEnquiry's
  // guards in services/api.ts. Omit the action entirely rather than
  // showing it disabled or letting the click round-trip into an error
  // alert.
  // Phones: the eye icon is dropped from the header card and lives here instead.
  if (!isDesktop && can('sendEmails') && enquiry.booking_id && realEmail(enquiry.email)) {
    rowActions.push({ label: 'Preview Email', icon: Eye, onClick: handlePreviewEmail });
  }
  if (can('cancelBookings') && (enquiry.cancelled_at || canCancelBooking(enquiry))) {
    rowActions.push(
      enquiry.cancelled_at
        ? { label: 'Reactivate Booking', icon: RefreshCw, onClick: handleCancelToggle }
        : { label: 'Cancel Booking', icon: XCircle, danger: true, onClick: handleCancelToggle }
    );
  }
  if (can('cancelBookings')) {
    rowActions.push({ label: 'Delete', icon: Trash2, danger: true, onClick: handleDelete });
  }

  // Three short tabs so the bar fits a phone screen without sideways scrolling.
  // Traveller details open in the compact popup (pencil on the header card), not a tab.
  // Payments holds referral/credit and (for logins that can see payments) the invoices.
  // Tab names follow the login: an admin manages money and credit, so it reads "Payments"; a
  // salesperson only sees the referral/handler card and read-only invoices, so it reads
  // "Referral & Pay" (short enough to fit three tabs on a phone).
  const isAdminView = can('payments');
  const detailTabs: { key: DetailTabKey; label: string }[] = [
    { key: 'journey', label: isAdminView ? 'Journey' : 'My Journey' },
    { key: 'payments', label: isAdminView ? 'Payments' : 'Referral & Pay' },
    { key: 'activity', label: 'Activity' },
  ];
  const visibleTab: DetailTabKey = detailTabs.some(t => t.key === activeTab) ? activeTab : 'journey';

  return (
    <AdminLayout title="Enquiry Details" scrollRestorationReady>
      <div className="w-full space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <button
            onClick={() => navigate('/admin/enquiries')}
            className="inline-flex items-center gap-1.5 text-sm font-button font-medium text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            <ArrowLeft size={15} aria-hidden="true" /> Back to Enquiries
          </button>
          <AdminEnquiryNavigator current={enquiry} all={allEnquiries} onSelect={handleSelectEnquiry} />
        </div>

        {/* Desktop: main record (header, journey, ledger) on the left ~2/3,
            a fixed-context sidebar (who/what + history) on the right ~1/3 —
            the sidebar column never needs to scroll past the main column to
            check who you're talking to. Phones and tablets get the tabbed
            layout in the other branch. */}
        {isDesktop ? (
        <div className="grid grid-cols-3 gap-4 items-start">
        <div className="col-span-2 space-y-4 min-w-0">

        <AdminEnquiryHeaderCard
          enquiry={enquiry}
          busyAction={busyAction}
          busyStatus={busyStatus}
          busyFollowUp={busyFollowUp}
          onCopyBookingId={handleCopyBookingId}
          onAdvance={handleAdvance}
          onMarkNotInterested={handleMarkNotInterested}
          onOpenFollowUp={handleOpenFollowUp}
          rowActions={rowActions}
          onDownloadInvoice={(canViewPayments || isSales) && enquiry.booking_id ? handleDownloadInvoice : undefined}
          onShareInvoice={(canViewPayments || isSales) && enquiry.booking_id ? handleShareInvoice : undefined}
          onEmailBooking={can('sendEmails') && enquiry.booking_id && realEmail(enquiry.email) ? handleSendBookingEmail : undefined}
          emailStat={bookingEmailStatFromLog(activityLog)}
          onPreviewEmail={can('sendEmails') && enquiry.booking_id && realEmail(enquiry.email) ? handlePreviewEmail : undefined}
          invoiceBusyAction={invoiceBusyAction}
          onOpenTraveller={() => { openEdit(enquiry); setTravellerOpen(true); }}
        />

        <AdminEnquiryJourneyCard
          part="money"
          enquiry={enquiry}
          busyAction={busyAction}
          onOpenPayment={openPayment}
          onMarkCompleted={handleMarkCompleted}
          paymentForm={paymentForm}
          setPaymentForm={setPaymentForm}
          paymentErrors={paymentErrors}
          hasPaymentErrors={hasPaymentErrors}
          savingPayment={savingPayment}
          onSavePayment={handleSavePayment}
          payments={payments}
          paymentsLoading={paymentsLoading}
          togglingNoShow={togglingNoShow}
          onToggleNoShow={handleToggleNoShow}
          getTripPrice={getTripPrice}
          getTripChildFareAmount={getTripChildFareAmount}
          readOnly={!canViewPayments}
          takeNeeded={paymentTakeNeeded}
        />

        {canSeePayments && (
        <AdminEnquiryInvoicesCard
          readOnly={!can('payments')}
          enquiry={enquiry}
          payments={payments}
          paymentsLoading={paymentsLoading}
          showAllInvoices={showAllInvoices}
          setShowAllInvoices={setShowAllInvoices}
          onAddInvoice={openPayment}
          onMarkPaid={inv => markPaid.open(inv)}
          markPaidBusyId={markPaid.busyId}
          onShareInvoice={shareInvoice}
          onDownloadInvoice={downloadInvoice}
          invoiceBusy={invoiceBusyAction !== null}
          invoiceBusyId={invoiceBusyId}
        />
        )}

        </div>{/* /main column */}

        <div className="col-span-1 space-y-4 min-w-0">

        <AdminEnquiryJourneyCard
          part="journey"
          enquiry={enquiry}
          busyAction={busyAction}
          onOpenPayment={openPayment}
          onMarkCompleted={handleMarkCompleted}
          paymentForm={paymentForm}
          setPaymentForm={setPaymentForm}
          paymentErrors={paymentErrors}
          hasPaymentErrors={hasPaymentErrors}
          savingPayment={savingPayment}
          onSavePayment={handleSavePayment}
          payments={payments}
          paymentsLoading={paymentsLoading}
          togglingNoShow={togglingNoShow}
          onToggleNoShow={handleToggleNoShow}
          getTripPrice={getTripPrice}
          getTripChildFareAmount={getTripChildFareAmount}
          readOnly={!canViewPayments}
          takeNeeded={paymentTakeNeeded}
        />

        <CustomerSales key={enquiry.id} enquiry={enquiry} sales={!can('payments')} refresh={load} />


        <AdminEnquiryActivityTimeline activityLog={activityLog} loading={activityLogLoading} />

        </div>{/* /sidebar column */}
        </div>
        ) : (
        <>
        <AdminEnquiryHeaderCard
          enquiry={enquiry}
          busyAction={busyAction}
          busyStatus={busyStatus}
          busyFollowUp={busyFollowUp}
          onCopyBookingId={handleCopyBookingId}
          onAdvance={handleAdvance}
          onMarkNotInterested={handleMarkNotInterested}
          onOpenFollowUp={handleOpenFollowUp}
          rowActions={rowActions}
          onDownloadInvoice={(canViewPayments || isSales) && enquiry.booking_id ? handleDownloadInvoice : undefined}
          onShareInvoice={(canViewPayments || isSales) && enquiry.booking_id ? handleShareInvoice : undefined}
          onEmailBooking={can('sendEmails') && enquiry.booking_id && realEmail(enquiry.email) ? handleSendBookingEmail : undefined}
          emailStat={bookingEmailStatFromLog(activityLog)}
          invoiceBusyAction={invoiceBusyAction}
          onOpenTraveller={() => { openEdit(enquiry); setTravellerOpen(true); }}
        />

        {/* Everything below the header card is split into tabs, one group per
            topic, so the page isn't one long scroll. Only the open tab renders. */}
        <div>
          <div role="tablist" aria-label="Enquiry details sections" className={pillGroup + ' flex w-full'}>
            {detailTabs.map(t => (
              <button
                key={t.key}
                type="button"
                role="tab"
                id={`enquiry-tab-${t.key}`}
                aria-selected={visibleTab === t.key}
                aria-controls={`enquiry-panel-${t.key}`}
                onClick={() => switchTab(t.key)}
                className={pillBtn(visibleTab === t.key) + ' flex-1 !px-1 text-center'}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div
          role="tabpanel"
          id={`enquiry-panel-${visibleTab}`}
          aria-labelledby={`enquiry-tab-${visibleTab}`}
          ref={tabPanelRef}
          style={heldHeight ? { minHeight: heldHeight } : undefined}
          className="space-y-4 min-w-0"
        >
          {visibleTab === 'journey' && (
            <AdminEnquiryJourneyCard
              enquiry={enquiry}
              busyAction={busyAction}
              onOpenPayment={openPayment}
              onMarkCompleted={handleMarkCompleted}
              paymentForm={paymentForm}
              setPaymentForm={setPaymentForm}
              paymentErrors={paymentErrors}
              hasPaymentErrors={hasPaymentErrors}
              savingPayment={savingPayment}
              onSavePayment={handleSavePayment}
              payments={payments}
              paymentsLoading={paymentsLoading}
              togglingNoShow={togglingNoShow}
              onToggleNoShow={handleToggleNoShow}
              getTripPrice={getTripPrice}
              getTripChildFareAmount={getTripChildFareAmount}
              readOnly={!canViewPayments}
              takeNeeded={paymentTakeNeeded}
              compact
            />
          )}

          {visibleTab === 'payments' && (
            <>
              <CustomerSales key={enquiry.id} enquiry={enquiry} sales={!can('payments')} refresh={load} />
              {canSeePayments && (
                <AdminEnquiryInvoicesCard
                  readOnly={!can('payments')}
                  enquiry={enquiry}
                  payments={payments}
                  paymentsLoading={paymentsLoading}
                  showAllInvoices={showAllInvoices}
                  setShowAllInvoices={setShowAllInvoices}
                  onAddInvoice={openPayment}
                  onMarkPaid={inv => markPaid.open(inv)}
                  markPaidBusyId={markPaid.busyId}
                  onShareInvoice={shareInvoice}
                  onDownloadInvoice={downloadInvoice}
                  invoiceBusy={invoiceBusyAction !== null}
                  invoiceBusyId={invoiceBusyId}
                />
              )}
            </>
          )}

          {visibleTab === 'activity' && (
            <AdminEnquiryActivityTimeline activityLog={activityLog} loading={activityLogLoading} />
          )}
        </div>
        </>
        )}
      </div>

      {/* Traveller & Trip popup — opens straight into an editable form (the pencil
          next to the name starts the edit). Save or Cancel closes it; closing it any other
          way drops the half-finished edit. */}
      <Modal
        isOpen={travellerOpen}
        compactHeader
        onClose={() => { setTravellerOpen(false); setEditTarget(null); }}
        title="Traveller & Trip"
        size="md"
      >
        <AdminEnquiryTravellerCard
          embedded
          enquiry={enquiry}
          isGeneralContactMessage={isGeneralContactMessage}
          editing={!!editTarget}
          editForm={editForm}
          setEditForm={setEditForm}
          editTouched={editTouched}
          setEditTouched={setEditTouched}
          trips={trips}
          savingEdit={savingEdit}
          onStartEdit={() => openEdit(enquiry)}
          onCancelEdit={() => { setEditTarget(null); setTravellerOpen(false); }}
          onSaveEdit={async () => { if (await handleSaveEdit()) setTravellerOpen(false); }}
        />
      </Modal>

      <AdminEnquiryPaymentModal
        isOpen={canViewPayments && paymentOpen}
        onClose={() => setPaymentOpen(false)}
        enquiry={enquiry}
        paymentForm={paymentForm}
        setPaymentForm={setPaymentForm}
        paymentErrors={paymentErrors}
        hasPaymentErrors={hasPaymentErrors}
        savingPayment={savingPayment}
        onSave={handleSavePayment}
        payments={payments}
        paymentsLoading={paymentsLoading}
        togglingNoShow={togglingNoShow}
        onToggleNoShow={handleToggleNoShow}
        getTripPrice={getTripPrice}
        getTripChildFareAmount={getTripChildFareAmount}
      />

      {/* Record Contact Outcome — the New -> Contacted entry point. */}
      <ContactOutcomeModal
        target={contactOutcomeOpen ? enquiry : null}
        onClose={() => setContactOutcomeOpen(false)}
        onSave={handleSaveContactOutcome}
        saving={savingContactOutcome}
      />

      <MarkPaidModal
        target={markPaid.target}
        onClose={markPaid.close}
        form={markPaid.form}
        setForm={markPaid.setForm}
        onConfirm={markPaid.confirm}
        saving={markPaid.saving}
      />

      <AdminEnquiryNotInterestedModal
        isOpen={notInterestedOpen}
        onClose={() => setNotInterestedOpen(false)}
        closedReason={closedReason}
        setClosedReason={setClosedReason}
        busy={busyStatus}
        onConfirm={handleConfirmNotInterested}
      />

      <AdminEnquiryFollowUpModal
        target={followUpOpen ? enquiry : null}
        onClose={() => setFollowUpOpen(false)}
        followUpDate={followUpDate}
        setFollowUpDate={setFollowUpDate}
        followUpTime={followUpTime}
        setFollowUpTime={setFollowUpTime}
        saving={busyFollowUp}
        onSave={handleSaveFollowUp}
      />

      <AdminEnquiryCancelModal
        isOpen={cancelOpen}
        enquiry={enquiry}
        onClose={() => setCancelOpen(false)}
        cancelReason={cancelReason}
        setCancelReason={setCancelReason}
        cancelCharges={cancelCharges}
        setCancelCharges={setCancelCharges}
        cancelIsNoShow={cancelIsNoShow}
        setCancelIsNoShow={setCancelIsNoShow}
        cancelNotes={cancelNotes}
        setCancelNotes={setCancelNotes}
        cancelling={cancelling}
        onConfirm={handleConfirmCancel}
      />

      {/* Read-only preview of the booking-confirmation email — same
          to/subject/HTML handleSendBookingEmail would actually send, just
          rendered here for a look before committing to Email Booking
          Confirmation. The iframe is sized to its real content height
          (via onLoad below) rather than given its own fixed height +
          internal scrollbar: an iframe is a separate document, so it can't
          see this app's .app-scroll theming (--color-primary etc.) —
          letting it grow instead means the only scrollbar in play is the
          Modal body's own, already-themed one, matching every other
          scrollable modal in the app.
          sandbox="allow-same-origin" (no allow-scripts) keeps the email
          HTML fully non-executing while still letting the onLoad handler
          below read its rendered height — safe here since bookingEmail.ts
          escapes every enquiry field it interpolates and the markup never
          includes a <script>. */}
      <Modal
        isOpen={!!emailPreview}
        onClose={() => setEmailPreview(null)}
        title="Email Preview"
        size="xl"
      >
        {emailPreview && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="text-sm space-y-1 min-w-0">
                <p><span className="text-dark-muted">To:</span> <span className="text-dark font-medium">{emailPreview.to}</span></p>
                <p><span className="text-dark-muted">Subject:</span> <span className="text-dark font-medium">{emailPreview.subject}</span></p>
              </div>
              {/* Light/Dark toggle — see emailPreviewMode's doc comment
                  above: "Dark" is a simulated auto-invert, not a real
                  second template, so it's labelled accordingly rather than
                  implying the email itself ships two designs. */}
              <div className="inline-flex items-center rounded-md border border-background-warm p-0.5 shrink-0" role="group" aria-label="Preview color scheme">
                <button
                  type="button"
                  onClick={() => setEmailPreviewMode('light')}
                  className={`px-3 py-1.5 rounded-md text-xs font-button font-semibold transition-colors ${emailPreviewMode === 'light' ? 'bg-primary text-white' : 'text-dark-muted hover:text-dark'} min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setEmailPreviewMode('dark')}
                  title="Simulates clients that ignore the email's light-mode setting and auto-invert colors (e.g. Gmail's Android app) - not a separate dark template"
                  className={`px-3 py-1.5 rounded-md text-xs font-button font-semibold transition-colors ${emailPreviewMode === 'dark' ? 'bg-primary text-white' : 'text-dark-muted hover:text-dark'} min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                >
                  Dark
                </button>
              </div>
            </div>
            {emailPreviewMode === 'dark' && (
              <p className="text-dark-muted text-xs">
                This email is designed as one fixed light-mode template - most clients (including Gmail's web/desktop apps) will show it exactly like the Light tab. This Dark tab simulates the auto-invert some clients (like Gmail's Android app) apply on their own, ignoring that.
              </p>
            )}
            <div className={emailPreviewMode === 'dark' ? 'rounded-md bg-dark p-3' : ''}>
              <iframe
                title="Booking confirmation email preview"
                srcDoc={emailPreview.html}
                sandbox="allow-same-origin"
                scrolling="no"
                style={{ height: `${emailPreviewHeight}px`, filter: emailPreviewMode === 'dark' ? 'invert(1) hue-rotate(180deg)' : undefined }}
                className="w-full border border-background-warm rounded-md bg-white block"
                onLoad={(e) => {
                  const doc = e.currentTarget.contentDocument;
                  if (!doc) return;
                  const measure = () => {
                    const h = doc.documentElement?.scrollHeight || doc.body?.scrollHeight;
                    if (h) setEmailPreviewHeight(h);
                  };
                  measure();
                  // The iframe's own load event can fire before the two
                  // external Ulaa logo images (one of them the taller
                  // logo+tagline "footer" variant — see the .logo-dark
                  // comment in bookingEmail.ts) have actually finished
                  // decoding, since they're fetched from ulaatrips.com
                  // rather than bundled. Measuring again once every <img>
                  // is done catches that late reflow — otherwise the box
                  // above gets sized for a still-loading image and the
                  // logo/tagline below it ends up clipped under the
                  // iframe's fixed height instead of contained inside it.
                  const imgs = Array.from(doc.querySelectorAll('img'));
                  Promise.all(imgs.map(img => (
                    img.complete ? Promise.resolve() : new Promise<void>(resolve => {
                      img.addEventListener('load', () => resolve(), { once: true });
                      img.addEventListener('error', () => resolve(), { once: true });
                    })
                  ))).then(measure);
                }}
              />
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
