import { usePermissions } from '../../context/useAuth';
import { motion } from 'framer-motion';
import {
  Trash as Trash2,
  Envelope as Mail,
  Phone,
  Siren,
  ChatDots as MessageSquare,
  Users,
  UserPlus,
  CalendarBlank as CalendarDays,
  User,
} from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import FoodMark from '../../components/ui/FoodMark';
import { MobilePaginationFooter, ContactQuickLinks } from '../../components/ui/DataTableChrome';
import type { WaitlistEntry } from '../../types/types-index';
import { formatDate } from '../../utils/utils-index';
import { STATUS_CONFIG, foodBreakdown, messageWithoutFoodBreakdown, hasSeatOpen, canConvert } from './waitlistShared';
import {
  QueueRankBadge, ConvertedProgressBadge, SeatAvailabilityBadges,
  ConvertedStatusBadges, ConvertedBookingLinks, WaitlistStatusControl,
} from './WaitlistRowBits';
import { realEmail } from '../../utils/placeholderEmail';

interface AdminWaitlistMobileCardsProps {
  paginatedEntries: WaitlistEntry[];
  waitlistSafePage: number;
  waitlistTotalPages: number;
  waitlistRangeStart: number;
  waitlistRangeEnd: number;
  totalFiltered: number;
  onPageChange: (page: number) => void;
  seatsAvailable: Record<string, number>;
  cancelledEnquiryIds: Set<string>;
  groupLabel: (e: WaitlistEntry) => string;
  queueRank: Map<string, { rank: number; total: number }>;
  updating: string | null;
  onStatusChange: (id: string, status: WaitlistEntry['status']) => void;
  onDelete: (entry: WaitlistEntry) => void;
  onConvert: (entry: WaitlistEntry) => void;
}

/** The mobile card layout for the waitlist list — below sm. Purely
 *  presentational; all state, filtering/sorting, and row actions live in
 *  the page's hooks.
 *
 *  Extracted from AdminWaitlist.tsx (see that file's history for the
 *  original single-component version). */
export default function AdminWaitlistMobileCards({
  paginatedEntries, waitlistSafePage, waitlistTotalPages, waitlistRangeStart, waitlistRangeEnd,
  totalFiltered, onPageChange, seatsAvailable, cancelledEnquiryIds, groupLabel,
  queueRank, updating, onStatusChange, onDelete, onConvert,
}: AdminWaitlistMobileCardsProps) {
  const navigate = useNavigate();
  const { can } = usePermissions();

  return (
    <>
      <div className="sm:hidden space-y-3">
        {paginatedEntries.map(e => {
          const cfg = STATUS_CONFIG[e.status];
          return (
            <motion.div
              key={e.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-white rounded-lg shadow-card p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-dark truncate flex items-center gap-1.5">
                    {e.full_name}
                    {e.group_size && e.group_size > 1 && (
                      <span
                        title={`${groupLabel(e)} - waiting for ${e.group_size} seats together`}
                        className="inline-flex items-center gap-1 text-2xs font-button font-semibold px-1.5 py-0.5 rounded-md bg-background-warm text-dark-muted whitespace-nowrap"
                      >
                        <Users size={9} aria-hidden="true" /> {groupLabel(e)} · {e.group_size}
                      </span>
                    )}
                    <QueueRankBadge entry={e} queueRank={queueRank} />
                    <ConvertedProgressBadge entry={e} />
                  </p>
                  <p className="text-dark-muted text-xs truncate">{e.trip_title || 'Untitled trip'}</p>
                  <SeatAvailabilityBadges entry={e} seatsAvailable={seatsAvailable} />
                </div>
                <span className={`shrink-0 inline-flex items-center gap-1 text-2xs font-button font-semibold px-2 py-1 rounded-full whitespace-nowrap ${cfg.color}`}>
                  <cfg.icon size={11} className="shrink-0" aria-hidden="true" />
                  {cfg.label}
                </span>
              </div>

              <div className="text-xs text-dark-muted space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-warning-bg text-warning-fg inline-flex items-center justify-center shrink-0">
                      <Mail size={10} aria-hidden="true" />
                    </span>
                    <span className="truncate">{realEmail(e.email) || 'No email'}</span>
                  </p>
                  <ContactQuickLinks phone={e.phone} email={realEmail(e.email)} name={e.full_name} tripTitle={e.trip_title} />
                </div>
                <p className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-warning-bg text-warning-fg inline-flex items-center justify-center shrink-0">
                    <Phone size={10} aria-hidden="true" />
                  </span>
                  {e.phone}
                </p>
                <div className="border-b border-background-warm !mt-2.5 !mb-2.5" />
                {(e.age || e.food_preference || foodBreakdown(e)) && (
                  <p className="flex items-center flex-wrap gap-x-2 gap-y-1.5">
                    {e.age && (
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-warning-bg text-warning-fg inline-flex items-center justify-center shrink-0">
                            <User size={10} aria-hidden="true" />
                          </span>
                          {e.age} yrs
                        </span>
                        <span className="w-px h-3.5 bg-background-warm shrink-0" />
                      </>
                    )}
                    {foodBreakdown(e) ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-success-fg">
                          <FoodMark type="veg" size={11} /> {foodBreakdown(e)![1]} veg
                        </span>
                        <span className="text-dark-muted/75">/</span>
                        <span className="inline-flex items-center gap-1 text-danger-fg">
                          <FoodMark type="non_veg" size={11} /> {foodBreakdown(e)![2]} non-veg
                        </span>
                      </span>
                    ) : e.food_preference && (
                      <span className={`inline-flex items-center gap-1 ${e.food_preference === 'veg' ? 'text-success-fg' : 'text-danger-fg'}`}>
                        <FoodMark type={e.food_preference} size={11} /> {e.food_preference === 'veg' ? 'Veg' : 'Non-veg'}
                      </span>
                    )}
                    {(foodBreakdown(e) || e.food_preference) && (
                      <span className="w-px h-3.5 bg-background-warm shrink-0" />
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-warning-bg text-warning-fg inline-flex items-center justify-center shrink-0">
                        <CalendarDays size={10} aria-hidden="true" />
                      </span>
                      {formatDate(e.created_at, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </p>
                )}
                {e.city && <p>{e.city}</p>}
                {e.emergency_contact && <p className="flex items-center gap-1"><Siren size={12} weight="fill" className="shrink-0 text-danger-fg" aria-hidden="true" /> <span className="font-semibold text-danger-fg">Emergency:</span> {e.emergency_contact}</p>}
                {!(e.age || e.food_preference || foodBreakdown(e)) && (
                  <p className="flex items-center gap-1.5">
                    <CalendarDays size={11} className="shrink-0" aria-hidden="true" /> {formatDate(e.created_at, { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                )}
                {messageWithoutFoodBreakdown(e) && (
                  <p className="flex items-start gap-1.5 mt-1.5">
                    <MessageSquare size={12} className="shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{messageWithoutFoodBreakdown(e)}</span>
                  </p>
                )}
              </div>

              {canConvert(e) && can('cancelBookings') && (
                <button
                  onClick={() => onConvert(e)}
                  className={`w-full inline-flex items-center justify-center gap-1.5 text-sm font-button font-semibold py-2 rounded-md border transition-colors ${
                    hasSeatOpen(e, seatsAvailable)
                      ? 'bg-success-fg text-white border-success-fg hover:opacity-90'
                      : 'border-primary/40 text-primary hover:bg-primary/10'
                  } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                >
                  <UserPlus size={14} className="shrink-0" aria-hidden="true" />
                  Convert to Enquiry
                </button>
              )}

              <div className="flex items-center gap-2 pt-1">
                {e.status === 'converted' ? (
                  <div className="flex-1 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <ConvertedStatusBadges entry={e} cancelledEnquiryIds={cancelledEnquiryIds} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <ConvertedBookingLinks entry={e} onNavigate={id => navigate(`/admin/enquiries?enquiry=${id}`)} />
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col gap-1">
                    <WaitlistStatusControl
                      entry={e}
                      idPrefix="waitlist-status-mobile-"
                      updating={updating}
                      onStatusChange={onStatusChange}
                      expiryBadgeClassName="self-start"
                    />
                  </div>
                )}
                {can('deleteWaitlist') && (
                <button
                  onClick={() => onDelete(e)}
                  disabled={updating === e.id}
                  aria-label={`Remove ${e.full_name} from waitlist`}
                  className="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-full border border-primary/30 text-primary hover:bg-primary/5 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Mobile: same "Showing X–Y of N" + Prev/Next pagination the
          desktop table gets. */}
      <MobilePaginationFooter
        rangeStart={waitlistRangeStart}
        rangeEnd={waitlistRangeEnd}
        total={totalFiltered}
        itemLabel="signups"
        currentPage={waitlistSafePage}
        totalPages={waitlistTotalPages}
        onPageChange={onPageChange}
      />
    </>
  );
}
