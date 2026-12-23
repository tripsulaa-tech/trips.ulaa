// Barrel re-exporting every public API function from the domain modules in
// ./api/*.ts. Kept as a thin re-export layer (rather than inlining
// everything back into one file) so every existing `from '../services/api'`
// / `from './api'` import across the app keeps working unchanged, while the
// implementation itself lives in focused, per-domain files. See ./api/*.ts
// for the actual logic — this file intentionally has none of its own.
//
// Only the names that were exported from this file before the split are
// re-exported here (some domain modules export a couple of extra
// cross-module-only helpers — e.g. getWaitlistReservedCounts,
// logActivity — purely so sibling domain files can
// import them; those are deliberately NOT re-exported here, so the public
// surface of `services/api` is unchanged).

export {
  syncStartedTripAlbums,
  getUpcomingTrips,
  getOngoingTrips,
  getUpcomingTripBySlug,
  getUpcomingTripRedirectSlug,
  renameUpcomingTripSlug,
  getUpcomingTripByIdAdmin,
  getAllUpcomingTripsAdmin,
  createUpcomingTrip,
  updateUpcomingTrip,
  getTripDeletionImpact,
  deleteUpcomingTripCascade,
  freezeTripFinance,
  getTripFinanceSnapshots,
  saveTripFinanceSnapshot,
  getCompletedTrips,
  getCompletedTripsSummary,
  getCompletedTripBySlug,
  getAllCompletedTripsAdmin,
  likeCompletedTrip,
  unlikeCompletedTrip,
  createCompletedTrip,
  updateCompletedTrip,
  getCompletedTripDeletionImpact,
  deleteCompletedTripCascade,
} from './api/trips';

export {
  getGalleryImages,
  addGalleryImage,
  deleteGalleryImage,
  updateGalleryFeatured,
  updateGalleryOrder,
} from './api/gallery';

export {
  COVER_IMAGE_TARGET_SIZE_BYTES,
  uploadImage,
  uploadImageFromUrl,
  deleteImage,
  getStoragePathFromUrl,
  deleteImageByUrl,
} from './api/shared';

export {
  getActivityLog,
  getBookingEmailStats,
  submitEnquiry,
  submitContactEnquiry,
  submitGroupEnquiry,
  getTripSeatSnapshot,
  getEnquiries,
  updateEnquiryStatus,
  recordContactOutcome,
  updateEnquiryDetails,
  createManualEnquiry,
  setEnquiryFollowUp,
  setBookingFollowUp,
  checkInEnquiry,
  undoCheckInEnquiry,
  markEnquiryCompleted,
  recordPayment,
  getPaymentsForEnquiry,
  getAllPayments,
  generatePendingInvoice,
  addAddonCharge,
  markInvoicePaid,
  getUtrWarning,
  cancelEnquiry,
  setEnquiryNoShow,
  deleteEnquiry,
  uncancelEnquiry,
  recordRefund,
} from './api/enquiries';

export {
  submitWaitlist,
  getWaitlistEntries,
  updateWaitlistStatus,
  markWaitlistConverted,
  deleteWaitlistEntry,
} from './api/waitlist';

export {
  getTestimonials,
  getAllTestimonialsAdmin,
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
} from './api/testimonials';

export {
  getAllTripLeadersAdmin,
  createTripLeader,
  updateTripLeader,
  deleteTripLeader,
} from './api/tripLeaders';

export {
  getSiteContent,
  peekSiteContent,
  upsertSiteContent,
} from './api/siteContent';

export {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  clearAllNotifications,
  markPageNotificationsRead,
} from './api/notifications';

export {
  getCreatorRateCalculations,
  saveCreatorRateCalculation,
  deleteCreatorRateCalculation,
} from './api/creatorRateCalculator';

export {
  getCreatorCollaborations,
  saveCreatorCollaboration,
  updateCreatorCollaboration,
  deleteCreatorCollaboration,
  getCreatorCollabBrands,
  saveCreatorCollabBrand,
  updateCreatorCollabBrand,
  deleteCreatorCollabBrand,
} from './api/creatorCollaborations';

export {
  getNextInvoiceGeneratorNumber,
  getInvoiceGeneratorInvoices,
  saveInvoiceGeneratorInvoice,
  deleteInvoiceGeneratorInvoice,
} from './api/invoiceGenerator';
