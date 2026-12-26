import SearchInput from '../../components/ui/SearchInput';
import ListSkeleton from '../../components/ui/ListSkeleton';
import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  PencilSimple as Edit2,
  Trash as Trash2,
  Eye,
  EyeSlash as EyeOff,
  Download,
  Upload,
  ClipboardText as ClipboardList,
  Hourglass,
  FileArrowDown as FileDown,
  FileX,
  TextAa,
  Megaphone,
  SignIn as LogIn,
  CaretUp as ChevronUp,
  CaretDown as ChevronDown,
  
  
} from '@phosphor-icons/react';
import Button from '../../components/ui/Button';
import AddFab from '../../components/ui/AddFab';
import { getSessionRole } from '../../context/permissions';
import { useToast } from '../../components/ui/useToast';
import { shareTripReferral } from './shareReferral';
import { outlineBtn, primary } from '../salesCredit';
import ActionsMenu from '../../components/ui/ActionsMenu';
import type { ActionMenuItem } from '../../components/ui/ActionsMenu';
import type { UpcomingTrip } from '../../types/types-index';
import { formatDate } from '../../utils/utils-index';
import LoadErrorState from '../../components/ui/LoadErrorState';

interface AdminTripsTableProps {
  trips: UpcomingTrip[];
  loading: boolean;
  /** The trips list failed to load (shown instead of "No trips yet"). */
  loadError: boolean;
  onRetryLoad: () => void;
  pdfDownloadingId: string | null;
  importInputRef: React.RefObject<HTMLInputElement | null>;
  onImportInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportTemplate: () => void;
  onAddTrip: () => void;
  onView: (trip: UpcomingTrip) => void;
  onCheckIn: (trip: UpcomingTrip) => void;
  onEdit: (trip: UpcomingTrip) => void;
  onDelete: (trip: UpcomingTrip) => void;
  onTogglePublish: (trip: UpcomingTrip) => void;
  onToggleComingSoon: (trip: UpcomingTrip) => void;
  onToggleHidePdf: (trip: UpcomingTrip) => void;
  onToggleBannerHasText: (trip: UpcomingTrip) => void;
  onToggleSpecialOfferPromo: (trip: UpcomingTrip) => void;
  onMoveTrip: (index: number, dir: -1 | 1) => void;
  onDownloadPdf: (trip: UpcomingTrip) => void;
}

/** The Trips admin page's toolbar (Add Trip, status counts, Import/Export
 *  Template) plus the trips table itself with its per-row quick actions.
 *  Split out of the original single-file AdminTrips.tsx — see that
 *  component's own comment for the rest of the split. */
export default function AdminTripsTable({
  trips, loading, loadError, onRetryLoad, pdfDownloadingId,
  importInputRef, onImportInputChange, onExportTemplate,
  onAddTrip, onView, onCheckIn, onEdit, onDelete,
  onTogglePublish, onToggleComingSoon, onToggleHidePdf, onToggleBannerHasText, onToggleSpecialOfferPromo, onMoveTrip, onDownloadPdf,
}: AdminTripsTableProps) {
  const toast = useToast();
  const shareLink = (trip: UpcomingTrip) => shareTripReferral(trip.slug, trip.title)
    .then(r => { if (r === 'copied') toast.success('Referral link copied.'); })
    .catch(err => toast.error((err as Error).message));
  const publishedCount = trips.filter(t => t.status === 'published').length;
  const comingSoonCount = trips.filter(t => t.status === 'coming_soon').length;
  const draftCount = trips.filter(t => t.status === 'draft').length;

  // Filters (search + status) only change what is listed here. Reordering is
  // paused while one is active because the arrows move a trip within the full
  // homepage order, which would look wrong on a partial list.
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<UpcomingTrip['status'] | null>(null);
  const isFiltered = query.trim() !== '' || statusFilter !== null;
  const q = query.trim().toLowerCase();
  const visibleTrips = trips
    .map((trip, index) => ({ trip, index }))
    .filter(({ trip }) =>
      (statusFilter === null || trip.status === statusFilter) &&
      (q === '' || `${trip.title} ${trip.destination ?? ''}`.toLowerCase().includes(q)),
    );
  const clearFilters = () => { setQuery(''); setStatusFilter(null); };
  const toggleStatus = (status: UpcomingTrip['status']) => setStatusFilter(prev => (prev === status ? null : status));
  const pillClass = (status: UpcomingTrip['status'], tone: string) =>
    `inline-flex flex-auto sm:flex-none items-center justify-center gap-1.5 h-9 whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 text-xs font-button font-semibold px-1.5 sm:px-2.5 py-1 rounded-md transition-shadow ${tone} ${
      statusFilter === status ? 'ring-2 ring-primary' : 'hover:ring-1 hover:ring-primary/40'
    }`;

  // Everything except Edit and Delete lives in each row's ⋮ menu, so the
  // Actions column stays short instead of carrying seven icon buttons.
  // Labels name the action the click will perform (e.g. "Unpublish" on a
  // published trip), and the hover title keeps the longer explanation.
  const rowMenuItems = (trip: UpcomingTrip): ActionMenuItem[] => [
    {
      label: 'Share referral link',
      icon: Eye,
      hidden: getSessionRole() !== 'sales',
      onClick: () => void shareLink(trip),
      title: 'Share this trip with your personal referral link so enquiries are credited to you',
    },
    {
      label: 'Preview page',
      icon: Eye,
      onClick: () => window.open(`/admin/trips/${trip.id}/preview`, '_blank', 'noopener'),
      title: 'Open this trip\'s full details page exactly as visitors will see it - works for drafts too, nothing is published',
    },
    {
      label: 'Check-in',
      icon: LogIn,
      onClick: () => onCheckIn(trip),
      title: 'See everyone in Booked status for this trip',
    },
    {
      label: trip.status === 'coming_soon' ? 'Switch to Published' : 'Mark as Coming Soon',
      icon: Hourglass,
      onClick: () => onToggleComingSoon(trip),
      title: trip.status === 'coming_soon' ? 'Switch to fully Published (show full trip)' : 'Mark as Coming Soon (show only cover + title)',
    },
    {
      label: trip.status === 'draft' ? 'Publish' : 'Unpublish',
      icon: trip.status === 'draft' ? Eye : EyeOff,
      onClick: () => onTogglePublish(trip),
      title: trip.status === 'draft' ? 'Publish' : 'Unpublish (move to Draft)',
    },
    {
      label: pdfDownloadingId === trip.id ? 'Downloading PDF…' : 'Download PDF',
      icon: FileDown,
      onClick: () => onDownloadPdf(trip),
      disabled: pdfDownloadingId === trip.id,
      title: 'Download itinerary PDF',
    },
    {
      label: trip.hide_pdf_download ? 'Show PDF Download' : 'Hide PDF Download',
      icon: FileX,
      onClick: () => onToggleHidePdf(trip),
      title: trip.hide_pdf_download ? 'PDF download is hidden from users on the trip page. Click to show it again' : 'Hide the PDF download option from users on the trip page',
    },
    {
      label: trip.banner_has_text ? 'Show Hero Title' : 'Hide Hero Title',
      icon: TextAa,
      onClick: () => onToggleBannerHasText(trip),
      title: trip.banner_has_text ? 'The title is hidden on the trip page hero because the banner already contains it. Click to show it again' : 'Hide the title on the trip page hero - use when the banner image already has the title written on it',
    },
    {
      label: trip.hide_special_offer_promo ? 'Show Offer Popup' : 'Hide Offer Popup',
      icon: Megaphone,
      onClick: () => onToggleSpecialOfferPromo(trip),
      title: trip.hide_special_offer_promo ? 'Special-offer popup & badge are stopped for this trip. Click to show them again' : 'Stop the special-offer popup & badge from showing for this trip',
    },
  ];

  // Phone card: publish (eye) and Edit are icons on the card, so the menu drops publish and ends with Delete.
  const cardMenuItems = (trip: UpcomingTrip): ActionMenuItem[] => [
    ...rowMenuItems(trip).filter(item => item.label !== 'Publish' && item.label !== 'Unpublish'),
    { label: 'Delete trip', icon: Trash2, danger: true, onClick: () => onDelete(trip) },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="hidden sm:flex justify-end">
          <Button variant="primary" size="sm" onClick={onAddTrip}>
            <Plus size={16} aria-hidden="true" /> Add Trip
          </Button>
        </div>
        <AddFab onClick={onAddTrip} label="Add trip" />

        {/* Status breakdown + template import/export, grouped into one
            card instead of a bare sentence and two unlabeled icon
            buttons sitting directly on the page background — that read
            as leftover debug UI rather than an intentional toolbar.
            Each status gets its own color-coded pill (scannable at a
            glance, and wraps cleanly on narrow screens instead of one
            long sentence breaking mid-phrase); Import/Export get visible
            text labels instead of relying on a hover-only title. */}
        <div className="bg-white rounded-lg shadow-card p-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:gap-2">
            <ClipboardList size={18} className="hidden sm:block text-primary shrink-0" aria-hidden="true" />
            <button type="button" aria-pressed={statusFilter === 'published'} onClick={() => toggleStatus('published')} title="Show only Published trips" className={pillClass('published', 'bg-success-bg text-success-fg')}>
              <span className="w-1.5 h-1.5 rounded-full bg-success-fg shrink-0" aria-hidden="true" />
              {publishedCount} Published
            </button>
            <button type="button" aria-pressed={statusFilter === 'coming_soon'} onClick={() => toggleStatus('coming_soon')} title="Show only Coming Soon trips" className={pillClass('coming_soon', 'bg-warning-bg text-warning-fg')}>
              <span className="w-1.5 h-1.5 rounded-full bg-gold-500 shrink-0" aria-hidden="true" />
              {comingSoonCount} Coming Soon
            </button>
            <button type="button" aria-pressed={statusFilter === 'draft'} onClick={() => toggleStatus('draft')} title="Show only Draft trips" className={pillClass('draft', 'bg-background-warm text-dark-muted')}>
              <span className="w-1.5 h-1.5 rounded-full bg-dark-muted shrink-0" aria-hidden="true" />
              {draftCount} Draft
            </button>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json,application/zip,.zip"
              className="hidden"
              onChange={onImportInputChange}
            />
            <button
              onClick={() => importInputRef.current?.click()}
              title="Import Template"
              type="button"
              className={outlineBtn + ' !min-h-9 !py-1 !text-xs'}
            >
              <Upload size={16} weight="duotone" aria-hidden="true" /> Import
            </button>
            <button
              onClick={onExportTemplate}
              title="Export Template"
              type="button"
              className={primary + ' !min-h-9 !py-1 !text-xs gap-1.5'}
            >
              <Download size={16} weight="duotone" aria-hidden="true" /> Export
            </button>
          </div>
        </div>
        {trips.length > 1 && (
          <SearchInput
            value={query}
            onChange={e => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder="Search trips by name or destination"
            aria-label="Search trips"
          />
        )}
        {trips.length > 1 && !isFiltered && (
          <p className="text-xs text-dark-muted flex items-center gap-1.5 px-1">
            <ChevronUp size={12} className="shrink-0" aria-hidden="true" />
            Use the ↑/↓ arrows next to each trip to set the order cards appear in on the homepage and the full Trips page.
          </p>
        )}
      </div>

      {loading ? (
        <ListSkeleton rows={4} />
      ) : loadError && trips.length === 0 ? (
        <LoadErrorState what="the trips" onRetry={onRetryLoad} />
      ) : trips.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-lg shadow-card">
          <p className="font-display text-xl text-dark-muted mb-4">No trips yet.</p>
          <Button variant="primary" size="md" className="max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]" onClick={onAddTrip}><Plus size={16} aria-hidden="true" /> Add Your First Trip</Button>
        </div>
      ) : visibleTrips.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow-card">
          <p className="text-dark-muted mb-3">No trips match your filters.</p>
          <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>
        </div>
      ) : (
        <>
          {/* Mobile (below sm): a card per trip — the desktop table's hidden
              md/lg columns (destination, date, seats) plus a 112px-wide
              Actions column squeezing a row of icon buttons meant a phone was left
              with a cramped, hard-to-tap row, so this gives every field and
              action room to breathe instead. Same pattern as AdminAlbums /
              AdminTripLeaders. */}
          <div className="sm:hidden space-y-3">
            {visibleTrips.map(({ trip, index }) => {
              const seatsLeft = Math.max(0, trip.total_seats - trip.seats_booked);
              return (
                <motion.div
                  key={trip.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="bg-white rounded-lg shadow-card p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {trip.cover_image ? (
                        <img src={trip.cover_image} alt={trip.title} className="w-12 h-12 rounded-md object-cover flex-shrink-0" loading="lazy" decoding="async" />
                      ) : (
                        <div className="w-12 h-12 rounded-md bg-background-warm flex-shrink-0" />
                      )}
                      <div className="min-w-0">
                        <button
                          onClick={() => onView(trip)}
                          className="text-sm font-medium text-dark text-left leading-snug w-full line-clamp-2 break-words hover:text-primary hover:underline underline-offset-2 block outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                          aria-label={`View details for ${trip.title}`}
                        >
                          {trip.title}
                        </button>
                        <p className="text-xs text-dark-muted truncate">{trip.destination}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex h-6 items-center text-xs font-button font-semibold px-2 rounded-md whitespace-nowrap ${
                      trip.status === 'published' ? 'bg-success-bg text-success-fg'
                      : trip.status === 'coming_soon' ? 'bg-warning-bg text-warning-fg'
                      : 'bg-background-warm text-dark-muted'
                    }`}>
                      {trip.status === 'published' ? 'Published' : trip.status === 'coming_soon' ? 'Coming Soon' : 'Draft'}
                    </span>
                    <span className="inline-flex h-6 items-center rounded-md bg-background-warm px-2 text-xs text-dark-muted whitespace-nowrap">
                      {formatDate(trip.start_date, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                    <span className="inline-flex h-6 items-center rounded-md bg-background-warm px-2 text-xs text-dark-muted whitespace-nowrap">
                      {trip.seats_booked}/{trip.total_seats} seats ({seatsLeft} left)
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-background-warm">
                    <div className="flex items-center gap-1">
                      {trips.length > 1 && (
                        <>
                          <button type="button" onClick={() => onMoveTrip(index, -1)} disabled={isFiltered || index === 0} aria-label={`Move ${trip.title} up`} className="p-2 rounded-full text-dark-muted hover:bg-background disabled:opacity-30 disabled:pointer-events-none outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"><ChevronUp size={15} aria-hidden="true" /></button>
                          <button type="button" onClick={() => onMoveTrip(index, 1)} disabled={isFiltered || index === trips.length - 1} aria-label={`Move ${trip.title} down`} className="p-2 rounded-full text-dark-muted hover:bg-background disabled:opacity-30 disabled:pointer-events-none outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"><ChevronDown size={15} aria-hidden="true" /></button>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => onTogglePublish(trip)} aria-label={trip.status === 'draft' ? `Publish ${trip.title}` : `Unpublish ${trip.title}`} className="p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]">
                        {trip.status === 'draft' ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
                      </button>
                      <button type="button" onClick={() => onEdit(trip)} aria-label={`Edit ${trip.title}`} className="p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px]"><Edit2 size={16} aria-hidden="true" /></button>
                      <ActionsMenu size="lg" sheetTitle={trip.title} label={`More actions for ${trip.title}`} items={cardMenuItems(trip)} />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Desktop (sm and up): the full table. */}
          <div className="hidden sm:block bg-white rounded-lg shadow-card overflow-hidden">
          <div className="overflow-x-auto scrollbar-hide">
            <table className="w-full text-sm">
              <caption className="sr-only">Trips</caption>
              <thead className="bg-background-warm text-dark font-medium">
                <tr>
                  <th className="px-2 py-4 text-center w-8"><span className="sr-only">Reorder</span></th>
                  <th className="px-4 py-4 text-left">Trip</th>
                  <th className="px-4 py-4 text-left hidden md:table-cell">Destination</th>
                  <th className="px-4 py-4 text-left hidden lg:table-cell">Date</th>
                  <th className="px-4 py-4 text-left hidden md:table-cell">Seats</th>
                  <th className="px-2 py-4 text-center whitespace-nowrap">Status</th>
                  <th className="px-3 py-4 text-right whitespace-nowrap w-[112px] sm:w-auto">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-warm">
                {visibleTrips.map(({ trip, index }) => (
                  <motion.tr key={trip.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-background/50">
                    <td className="px-2 py-4">
                      <div className="flex flex-col items-center">
                        <button onClick={() => onMoveTrip(index, -1)} disabled={isFiltered || index === 0} aria-label={`Move ${trip.title} up`} title="Move up (homepage order)" className="p-0.5 rounded-md hover:bg-background disabled:opacity-30 text-dark-muted min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"><ChevronUp size={13} aria-hidden="true" /></button>
                        <button onClick={() => onMoveTrip(index, 1)} disabled={isFiltered || index === trips.length - 1} aria-label={`Move ${trip.title} down`} title="Move down (homepage order)" className="p-0.5 rounded-md hover:bg-background disabled:opacity-30 text-dark-muted min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"><ChevronDown size={13} aria-hidden="true" /></button>
                      </div>
                    </td>
                    <td className="px-4 py-4 font-medium text-dark truncate max-w-[150px] sm:max-w-none">
                      <button
                        onClick={() => onView(trip)}
                        className="text-left hover:text-primary hover:underline underline-offset-2 truncate min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                        title="View details"
                      >
                        {trip.title}
                      </button>
                    </td>
                    <td className="px-4 py-4 text-dark-muted hidden md:table-cell truncate">{trip.destination}</td>
                    <td className="px-4 py-4 text-dark-muted hidden lg:table-cell whitespace-nowrap">{formatDate(trip.start_date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="px-4 py-4 text-dark-muted hidden md:table-cell whitespace-nowrap">
                      {trip.seats_booked}/{trip.total_seats}
                      <span className="text-xs text-dark-muted/75 ml-1">
                        ({Math.max(0, trip.total_seats - trip.seats_booked)} left)
                      </span>
                    </td>
                    <td className="px-2 py-4 text-center">
                      <span className={`inline-block text-xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${
                        trip.status === 'published' ? 'bg-success-bg text-success-fg'
                        : trip.status === 'coming_soon' ? 'bg-warning-bg text-warning-fg'
                        : 'bg-background-warm text-dark-muted'
                      }`}>
                        {trip.status === 'published' ? 'Published' : trip.status === 'coming_soon' ? 'Coming Soon' : 'Draft'}
                      </span>
                    </td>
                    <td className="pl-2 pr-2 sm:pl-4 sm:pr-3 py-4 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-0.5 sm:gap-1.5">
                        <button onClick={() => onEdit(trip)} aria-label={`Edit ${trip.title}`} className="inline-flex items-center justify-center flex-shrink-0 p-2 sm:p-1.5 rounded-full hover:bg-background active:bg-background text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]" title="Edit">
                          <Edit2 size={15} aria-hidden="true" />
                        </button>
                        <button onClick={() => onDelete(trip)} aria-label={`Delete ${trip.title}`} className="inline-flex items-center justify-center flex-shrink-0 p-2 sm:p-1.5 rounded-full hover:bg-primary/5 active:bg-primary/5 text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]" title="Delete">
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                        <ActionsMenu variant="plain" label={`More actions for ${trip.title}`} items={rowMenuItems(trip)} />
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </>
      )}
    </div>
  );
}
