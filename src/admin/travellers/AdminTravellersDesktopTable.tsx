import TwoActions from '../../components/ui/TwoActions';
import { useState } from 'react';
import {
  Phone, Envelope as Mail, MapPin, Repeat, Warning, Siren,
  PencilSimple as Edit2, Trash as Trash2, ArrowsMerge,
  CaretUp as ChevronUp, CaretDown as ChevronDown, Hourglass,
} from '@phosphor-icons/react';
import { TableHeaderBar, TablePagination } from '../../components/ui/DataTableChrome';
import { formatDate, getInitials, getWhatsAppLink } from '../../utils/utils-index';
import { journeyBadge } from '../enquiries/AdminEnquiryCommon';
import { latestWaitlistEntry } from './travellerContacts';
import type { TravellerContact } from './travellerContacts';
import { WAITLIST_STATUS_LABEL } from './travellerProfile';

interface AdminTravellersDesktopTableProps {
  pageItems: TravellerContact[];
  rangeStart: number;
  rangeEnd: number;
  total: number;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  safePage: number;
  totalPages: number;
  setPage: (page: number) => void;
  onEdit: (contact: TravellerContact) => void;
  onMerge: (contact: TravellerContact) => void;
  onDelete: (contact: TravellerContact) => void;
  // Opens the traveller profile panel (click on the row or the name).
  onOpenProfile: (contact: TravellerContact) => void;
  // Contact whose profile is currently open — its row stays highlighted.
  selectedKey?: string | null;
  deletingKey: string | null;
  // Keys of contacts whose phone number is also used by a different traveller.
  sharedPhoneKeys?: Set<string>;
}

/** Desktop/tablet table view of the Contact Book — same data and actions
 *  as AdminTravellerCard's mobile card, laid out as rows instead of
 *  stacked cards (the same split AdminTripLeaders and Admin Enquiries use
 *  between their mobile cards and desktop tables). A contact with more
 *  than one trip shows its most recent one inline plus a "+N more" note
 *  (full list on hover) rather than an expand/collapse toggle — a table
 *  row growing taller on click doesn't fit this layout the way it does in
 *  the mobile card. */
export default function AdminTravellersDesktopTable({
  pageItems, rangeStart, rangeEnd, total, searchQuery, setSearchQuery,
  safePage, totalPages, setPage, onEdit, onMerge, onDelete, onOpenProfile, selectedKey, deletingKey, sharedPhoneKeys,
}: AdminTravellersDesktopTableProps) {
  // Which contacts have their "+N more" trips opened out (by contact key).
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const toggleExpanded = (key: string) =>
    setExpandedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

  return (
    <div className="hidden sm:block bg-white rounded-lg shadow-card overflow-hidden">
      <TableHeaderBar
        title="Contact Book"
        pageSizeKey="travellers"
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        total={total}
        itemLabel="contacts"
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search name, phone, email, trip..."
      />
      <div className="overflow-x-auto scrollbar-hide mx-4 sm:mx-5 mb-4 sm:mb-5 rounded-md border border-background-warm">
        <table className="w-full text-sm">
          <thead className="bg-background-warm text-dark font-medium">
            <tr>
              <th className="px-4 py-4 text-left">Contact</th>
              <th className="px-4 py-4 text-left hidden md:table-cell">Reach</th>
              <th className="px-4 py-4 text-left hidden lg:table-cell">City</th>
              <th className="px-4 py-4 text-left">Trip</th>
              <th className="px-4 py-4 text-center">Status</th>
              <th className="px-4 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-background-warm">
            {pageItems.map(contact => {
              const latestTrip = contact.trips[0];
              const waitEntry = contact.waitlistOnly ? latestWaitlistEntry(contact) : undefined;
              const badge = latestTrip
                ? journeyBadge(latestTrip.representative)
                : waitEntry ? WAITLIST_STATUS_LABEL[waitEntry.status] : undefined;
              const extraTrips = contact.trips.slice(1);
              const isExpanded = expandedKeys.has(contact.key);
              return (
                <tr
                  key={contact.key}
                  // The whole row opens the profile, but anything interactive
                  // inside it (WhatsApp/email links, +N more, Edit/Merge/
                  // Delete) keeps doing its own thing.
                  onClick={e => { if (!(e.target as HTMLElement).closest('a,button')) onOpenProfile(contact); }}
                  aria-selected={selectedKey === contact.key}
                  className={`cursor-pointer transition-colors ${selectedKey === contact.key ? 'bg-primary/5' : 'hover:bg-background/50'}`}
                >
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-display font-bold text-xs flex-shrink-0">
                        {getInitials(contact.fullName, '?')}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onOpenProfile(contact)}
                            title={`Open ${contact.fullName}'s profile`}
                            className="font-medium text-dark truncate max-w-[160px] text-left hover:text-primary hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-md min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                          >
                            {contact.fullName}
                          </button>
                          {contact.joinedTripCount > 1 && (
                            <span className="inline-flex items-center gap-1 text-2xs font-button font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-primary/10 text-primary shrink-0">
                              <Repeat size={9} aria-hidden="true" /> {contact.joinedTripCount} trips
                            </span>
                          )}
                          {contact.waitlistOnly && (
                            <span className="inline-flex items-center gap-1 text-2xs font-button font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-warning-bg text-warning-fg shrink-0">
                              <Hourglass size={9} aria-hidden="true" /> Waitlist
                            </span>
                          )}
                          {sharedPhoneKeys?.has(contact.key) && (
                            <button
                              type="button"
                              onClick={() => onMerge(contact)}
                              title="Another traveller uses this phone number - click to review and merge"
                              className="inline-flex items-center gap-1 text-2xs font-button font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-warning-bg text-warning-fg shrink-0 hover:bg-warning-bg transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                            >
                              <Warning size={9} aria-hidden="true" /> Shared number
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-dark-muted truncate">Registered {formatDate(contact.registeredAt)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 hidden md:table-cell">
                    <div className="min-w-0">
                      {contact.phones.some(Boolean) ? (
                        contact.phones.map((ph, i) => (
                          <a
                            key={ph}
                            href={getWhatsAppLink(ph)}
                            target="_blank"
                            rel="noreferrer"
                            title={`Message ${contact.fullName} on WhatsApp`}
                            className="flex items-center gap-1.5 font-medium text-dark truncate hover:text-primary transition-colors"
                          >
                            {i > 0
                              ? <Siren size={12} weight="fill" className="shrink-0 text-danger-fg" aria-hidden="true" />
                              : <Phone size={12} className="shrink-0" aria-hidden="true" />} {ph}
                            {i > 0 && <span className="text-2xs font-semibold text-danger-fg">Emergency</span>}
                          </a>
                        ))
                      ) : (
                        <p className="font-medium text-dark-muted/75 truncate">No phone on file</p>
                      )}
                      {contact.email ? (
                        <a
                          href={`mailto:${contact.email}`}
                          title={`Email ${contact.fullName}`}
                          className="flex items-center gap-1.5 text-xs text-dark-muted truncate max-w-[180px] hover:text-primary transition-colors"
                        >
                          <Mail size={11} className="shrink-0" aria-hidden="true" /> {contact.email}
                        </a>
                      ) : (
                        <p className="text-xs text-dark-muted">-</p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-dark-muted hidden lg:table-cell">
                    {contact.city ? (
                      <span className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden="true" /> {contact.city}</span>
                    ) : '-'}
                  </td>
                  <td className="px-4 py-4 text-dark-muted max-w-[220px]">
                    <p className="truncate">
                      {latestTrip
                        ? latestTrip.tripTitle
                        : waitEntry ? `Waiting: ${waitEntry.trip_title || 'a trip'}` : 'No trip on file'}
                    </p>
                    {contact.waitlistOnly && contact.waitlist.length > 1 && (
                      <p className="text-xs text-dark-muted">+{contact.waitlist.length - 1} more on waitlist</p>
                    )}
                    {extraTrips.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleExpanded(contact.key)}
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? `Hide ${contact.fullName}'s other trips` : `Show ${contact.fullName}'s ${extraTrips.length} other trip${extraTrips.length === 1 ? '' : 's'}`}
                        className="inline-flex items-center gap-0.5 text-xs text-primary hover:underline min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                      >
                        {isExpanded ? 'Show less' : `+${extraTrips.length} more`}
                        {isExpanded ? <ChevronUp size={11} aria-hidden="true" /> : <ChevronDown size={11} aria-hidden="true" />}
                      </button>
                    )}
                    {isExpanded && (
                      <ul className="mt-2 space-y-1.5">
                        {extraTrips.map(trip => {
                          const tripBadge = journeyBadge(trip.representative);
                          return (
                            <li key={trip.key} className="bg-background-warm/50 rounded-md px-2 py-1.5">
                              <p className="text-xs font-button font-semibold text-dark break-words">{trip.tripTitle}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span className={`text-2xs font-button font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md ${tripBadge.color}`}>
                                  {tripBadge.label}
                                </span>
                                {trip.seatCount > 1 && (
                                  <span className="text-2xs font-button font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-background text-dark-muted">
                                    Group of {trip.seatCount}
                                  </span>
                                )}
                                {trip.departureDate && (
                                  <span className="text-2xs text-dark-muted">{formatDate(trip.departureDate)}</span>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-4 text-center">
                    {badge && (
                      <span className={`inline-flex text-2xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${badge.color}`}>
                        {badge.label}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    {contact.waitlistOnly ? (
                      <p className="text-right text-2xs text-dark-muted">Manage on the Waitlist page</p>
                    ) : (
                    <div className="flex items-center justify-end gap-1"><TwoActions>
                      <button
                        type="button"
                        onClick={() => onEdit(contact)}
                        aria-label={`Edit ${contact.fullName}`}
                        className="inline-flex items-center justify-center p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                      >
                        <Edit2 size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMerge(contact)}
                        title="Merge with another contact"
                        aria-label={`Merge ${contact.fullName} with another contact`}
                        className="inline-flex items-center justify-center p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                      >
                        <ArrowsMerge size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(contact)}
                        disabled={deletingKey === contact.key}
                        aria-label={`Delete ${contact.fullName}`}
                        className="inline-flex items-center justify-center p-2 rounded-full hover:bg-primary/5 text-dark-muted hover:text-primary transition-colors disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </TwoActions></div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <TablePagination currentPage={safePage} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
}
