import TwoActions from '../../components/ui/TwoActions';
import { useState } from 'react';
import {
  Phone, Envelope as Mail, MapPin, Repeat, Warning, Siren,
  PencilSimple as Edit2, Trash as Trash2, ArrowsMerge,
  CaretUp as ChevronUp, CaretDown as ChevronDown, Hourglass,
} from '@phosphor-icons/react';
import { formatDate, getInitials, getWhatsAppLink } from '../../utils/utils-index';
import { journeyBadge } from '../enquiries/AdminEnquiryCommon';
import { latestWaitlistEntry } from './travellerContacts';
import type { TravellerContact } from './travellerContacts';
import { WAITLIST_STATUS_LABEL } from './travellerProfile';

// Same card shell/layout as the Trip Leaders directory (see
// AdminTripLeaders.tsx's mobile card and the reference screenshot): avatar
// + name/subtitle on the left, a status pill top-right, a description
// line, then a divider with a left-side toggle and right-side action
// icons. Trip Leaders' up/down pair reorders a fixed list; travellers
// aren't reorderable, so that slot becomes a single expand/collapse
// chevron for this contact's trip history instead. There's no
// publish/unpublish concept for a traveller, so only Edit and Delete
// appear on the right.
//
// This is a contact book, not a payments ledger — no lifetime-paid or
// per-trip amount figures are shown here; that lives on the trip/
// Enquiries side. Position in the list (sorted by registration date, see
// buildTravellerContacts' final sort) is conveyed via pagination alone —
// no per-row serial number.
export default function AdminTravellerCard({
  contact,
  onOpenProfile,
  onEdit,
  onMerge,
  onDelete,
  deleting,
  sharedPhone = false,
}: {
  contact: TravellerContact;
  // Opens the traveller profile (tap the avatar/name).
  onOpenProfile: () => void;
  onEdit: () => void;
  onMerge: () => void;
  onDelete: () => void;
  deleting: boolean;
  // True when a different traveller uses the same phone number.
  sharedPhone?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const latestTrip = contact.trips[0];
  const waitEntry = contact.waitlistOnly ? latestWaitlistEntry(contact) : undefined;
  const badge = latestTrip
    ? journeyBadge(latestTrip.representative)
    : waitEntry ? WAITLIST_STATUS_LABEL[waitEntry.status] : undefined;

  return (
    <div className="bg-white rounded-lg shadow-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label={`Open ${contact.fullName}'s profile`}
            className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-display font-bold text-sm flex-shrink-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
          >
            {getInitials(contact.fullName, '?')}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={onOpenProfile}
                className="text-sm font-medium text-dark truncate text-left hover:text-primary hover:underline underline-offset-2 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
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
              {sharedPhone && (
                <button
                  type="button"
                  onClick={onMerge}
                  title="Another traveller uses this phone number - tap to review and merge"
                  className="inline-flex items-center gap-1 text-2xs font-button font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-warning-bg text-warning-fg shrink-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                >
                  <Warning size={9} aria-hidden="true" /> Shared number
                </button>
              )}
            </div>
            <p className="text-xs text-dark-muted truncate">
              Registered {formatDate(contact.registeredAt)}
            </p>
          </div>
        </div>
        {badge && (
          <span className={`shrink-0 text-2xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${badge.color}`}>
            {badge.label}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1 text-sm text-dark-muted leading-relaxed">
        {contact.phones.some(Boolean) ? (
          contact.phones.map((ph, i) => (
            <a
              key={ph}
              href={getWhatsAppLink(ph)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-primary transition-colors"
            >
              {i > 0
                ? <Siren size={12} weight="fill" className="text-danger-fg" aria-hidden="true" />
                : <Phone size={12} aria-hidden="true" />} {ph}
              {i > 0 && <span className="text-2xs font-semibold text-danger-fg">Emergency</span>}
            </a>
          ))
        ) : (
          <span className="inline-flex items-center gap-1 text-dark-muted/75">
            <Phone size={12} aria-hidden="true" /> No phone on file
          </span>
        )}
        {contact.email && (
          <span className="inline-flex items-center gap-1 truncate">
            <Mail size={12} aria-hidden="true" /> {contact.email}
          </span>
        )}
        {contact.city && (
          <span className="inline-flex items-center gap-1">
            <MapPin size={12} aria-hidden="true" /> {contact.city}
          </span>
        )}
      </div>

      {contact.waitlistOnly && waitEntry && (
        <p className="text-xs text-dark-muted">
          Waiting for <span className="font-semibold text-dark">{waitEntry.trip_title || 'a trip'}</span>
          {contact.waitlist.length > 1 ? ` +${contact.waitlist.length - 1} more` : ''}
        </p>
      )}

      {expanded && (
        <div className="space-y-1.5 pt-1">
          {contact.trips.map(trip => {
            const tripBadge = journeyBadge(trip.representative);
            return (
              <div
                key={trip.key}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-background-warm/50 rounded-md px-2.5 py-1.5"
              >
                <div className="min-w-0 flex items-center gap-2 flex-wrap">
                  <span className="font-button font-semibold text-xs text-dark truncate">{trip.tripTitle}</span>
                  {trip.seatCount > 1 && (
                    <span className="text-2xs font-button font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-background text-dark-muted">
                      Group of {trip.seatCount}
                    </span>
                  )}
                  {trip.departureDate && (
                    <span className="text-2xs text-dark-muted">{formatDate(trip.departureDate)}</span>
                  )}
                </div>
                <span className={`text-2xs font-button font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md shrink-0 ${tripBadge.color}`}>
                  {tripBadge.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-background-warm">
        {contact.trips.length > 1 ? (
          <button
            type="button"
            onClick={() => setExpanded(v => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? `Hide ${contact.fullName}'s trips` : `Show all of ${contact.fullName}'s trips`}
            className="inline-flex items-center gap-1 p-2 rounded-full text-dark-muted hover:bg-background transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
          >
            {expanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
          </button>
        ) : (
          <span />
        )}
        {contact.waitlistOnly ? (
          <span className="text-2xs text-dark-muted">Manage on the Waitlist page</span>
        ) : (
        <div className="flex items-center gap-1"><TwoActions>
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${contact.fullName}`}
            className="inline-flex items-center justify-center p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
          >
            <Edit2 size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onMerge}
            title="Merge with another contact"
            aria-label={`Merge ${contact.fullName} with another contact`}
            className="inline-flex items-center justify-center p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
          >
            <ArrowsMerge size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            aria-label={`Delete ${contact.fullName}`}
            className="inline-flex items-center justify-center p-2 rounded-full hover:bg-primary/5 text-dark-muted hover:text-primary transition-colors disabled:opacity-50 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </TwoActions></div>
        )}
      </div>
    </div>
  );
}
