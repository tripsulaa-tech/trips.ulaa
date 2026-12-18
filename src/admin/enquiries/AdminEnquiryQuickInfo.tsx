// Slim "at a glance" strip at the top of the Journey tab: which trip and when it leaves,
// plus one-tap Call / WhatsApp / Email so an admin on a phone doesn't have to open the
// Traveller tab just to reach the person. Only shows what's already on the enquiry.
import { CalendarBlank, EnvelopeSimple, MapPin, Phone, WhatsappLogo } from '@phosphor-icons/react';
import type { Enquiry } from '../../types/types-index';
import { whatsAppUrl } from '../../utils/formatPhone';
import { realEmail } from '../../utils/placeholderEmail';
import { formatDate } from '../../utils/utils-index';

const actionBtn =
  'flex-1 inline-flex items-center justify-center gap-1.5 h-10 rounded-md border-2 border-primary/30 text-primary text-xs sm:text-sm ' +
  'font-button font-semibold hover:bg-primary hover:text-white hover:border-primary transition-colors';

export default function AdminEnquiryQuickInfo({ enquiry }: { enquiry: Enquiry }) {
  const email = realEmail(enquiry.email);
  const firstName = enquiry.full_name.split(' ')[0];
  const hasTripInfo = !!enquiry.trip_title || !!enquiry.departure_date;
  if (!hasTripInfo && !enquiry.phone && !email) return null;

  return (
    <section className="bg-white rounded-lg shadow-card p-4 space-y-3" aria-label="Quick info">
      {hasTripInfo && (
        <div className="space-y-1.5 min-w-0">
          {enquiry.trip_title && (
            <p className="flex items-center gap-2 text-sm font-semibold text-dark min-w-0">
              <MapPin size={16} className="shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">{enquiry.trip_title}</span>
            </p>
          )}
          {enquiry.departure_date && (
            <p className="flex items-center gap-2 text-sm text-dark-muted">
              <CalendarBlank size={16} className="shrink-0 text-primary" aria-hidden="true" />
              Departs {formatDate(enquiry.departure_date, { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          )}
        </div>
      )}
      {(enquiry.phone || email) && (
        <div className={`flex gap-2 ${hasTripInfo ? 'pt-3 border-t border-background-warm' : ''}`}>
          {enquiry.phone && (
            <a href={`tel:${enquiry.phone}`} className={actionBtn} aria-label={`Call ${enquiry.full_name}`}>
              <Phone size={15} aria-hidden="true" /> Call
            </a>
          )}
          {enquiry.phone && (
            <a
              href={whatsAppUrl(enquiry.phone, encodeURIComponent(`Hi ${firstName},`))}
              target="_blank"
              rel="noopener noreferrer"
              className={actionBtn}
              aria-label={`WhatsApp ${enquiry.full_name}`}
            >
              <WhatsappLogo size={15} aria-hidden="true" /> WhatsApp
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`} className={actionBtn} aria-label={`Email ${enquiry.full_name}`}>
              <EnvelopeSimple size={15} aria-hidden="true" /> Email
            </a>
          )}
        </div>
      )}
    </section>
  );
}
