import type { UpcomingTrip } from '../types/types-index';
import { supabase } from '../services/supabase';
import { describeEmailError } from './bookingEmail';
import type { BookingEmailTemplate } from './bookingEmailTemplate';
import { formatDateRange, formatPrice, getActivePrice, getStrikeThroughPrice, getWhatsAppLink, publicSeatsLeft } from './utils-index';
import { LOGO_URL, SITE_ORIGIN, WHATSAPP_NUMBER } from '../constants/site';

/** What the "send trips" email / message says about one upcoming trip. */
export interface TripShareItem {
  id: string;
  title: string;
  destination: string;
  dates: string;
  duration: string;
  price: string | null;
  was: string | null;
  seatsLeft: number;
  fillingFast: boolean;
  comingSoon: boolean;
  url: string;
  image: string | null;
}

export function tripShareItem(t: UpcomingTrip): TripShareItem {
  const { activePrice, isEarlyBird, isSpecialOffer } = getActivePrice(
    t.price, t.early_bird_price, t.early_bird_deadline,
    t.special_offer_price, t.special_offer_date, t.special_offer_end_date,
    t.early_bird_seats, t.early_bird_seats_taken,
  );
  const was = getStrikeThroughPrice(activePrice, t.price, isEarlyBird, t.strike_through_price, isSpecialOffer);
  return {
    id: t.id,
    title: t.title,
    destination: t.destination,
    dates: t.start_date && t.end_date ? formatDateRange(t.start_date, t.end_date) : '',
    duration: t.duration || '',
    price: activePrice != null ? formatPrice(activePrice) : null,
    was: was != null ? formatPrice(was) : null,
    fillingFast: !!t.filling_fast,
    seatsLeft: publicSeatsLeft(t.total_seats, t.seats_booked, t.waitlist_reserved || 0),
    comingSoon: t.status === 'coming_soon',
    url: `${SITE_ORIGIN}/trips/${t.slug}`,
    // Only a full web address works inside an email.
    image: t.cover_image && /^https?:\/\//i.test(t.cover_image) ? t.cover_image : null,
  };
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const firstName = (name?: string | null) => (name ?? '').trim().split(/\s+/)[0] || '';

const seatsText = (i: TripShareItem) =>
  i.comingSoon ? 'Coming soon' : i.seatsLeft === 0 ? 'Fully booked: join the waitlist' : i.fillingFast ? 'Filling fast' : '';

export function tripsEmailSubject(items: TripShareItem[]): string {
  return items.length === 1 ? `${items[0].title}${items[0].dates ? ` · ${items[0].dates}` : ''}` : 'Upcoming Ulaa trips you might love';
}

/** The same message as plain text, to paste into WhatsApp, Instagram or an SMS. */
export function buildTripsText(items: TripShareItem[], name?: string | null, note?: string): string {
  const hi = firstName(name);
  const lines: string[] = [hi ? `Hi ${hi},` : 'Hi,'];
  if (note?.trim()) lines.push('', note.trim());
  lines.push('', items.length === 1 ? 'Here are the details of our upcoming trip:' : 'Here are our upcoming trips:', '');
  items.forEach((i, n) => {
    lines.push(`${items.length > 1 ? `${n + 1}. ` : ''}${i.title}`);
    const meta = [i.dates, i.duration, i.price ? `from ${i.price}` : '', seatsText(i)].filter(Boolean).join(' · ');
    if (meta) lines.push(meta);
    lines.push(i.url, '');
  });
  lines.push(`All trips: ${SITE_ORIGIN}/trips`, `Questions? Chat with us: ${getWhatsAppLink(WHATSAPP_NUMBER)}`);
  return lines.join('\n');
}

/** A light email in the same look as the booking email: logo, a card per trip, then buttons to see all trips or chat. */
export function buildTripsEmailHtml(items: TripShareItem[], t: BookingEmailTemplate, name?: string | null, note?: string): string {
  const BRAND = t.accentColour;
  const logo = t.logoUrl || LOGO_URL;
  const hi = firstName(name);
  const font = "Helvetica, Arial, sans-serif";
  const noteHtml = note?.trim()
    ? `<p style="margin: 0 0 14px; font-family: ${font}; font-size: 15px; line-height: 1.6; color: #2D2118;">${escapeHtml(note.trim()).replace(/\n/g, '<br>')}</p>`
    : '';

  const cards = items.map(i => {
    const seats = seatsText(i);
    return `
                <tr>
                  <td class="mobile-padding" style="padding: 0 32px 18px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border: 1px solid #EEE6D8; border-radius: 12px; border-collapse: separate; overflow: hidden;">
                      ${i.image ? `<tr><td style="font-size: 0; line-height: 0;"><a href="${escapeHtml(i.url)}"><img src="${escapeHtml(i.image)}" width="534" alt="${escapeHtml(i.title)}" style="display: block; width: 100%; height: auto; max-height: 220px; object-fit: cover;"></a></td></tr>` : ''}
                      <tr>
                        <td style="padding: 16px 18px 18px;">
                          <p style="margin: 0 0 4px; font-family: Georgia, 'Times New Roman', serif; font-size: 19px; line-height: 1.3; font-weight: 700; color: #2D2118;">${escapeHtml(i.title)}</p>
                          <p style="margin: 0 0 10px; font-family: ${font}; font-size: 13px; line-height: 1.5; color: #8A7864;">${escapeHtml([i.destination, i.dates, i.duration].filter(Boolean).join(' · '))}</p>
                          ${i.price ? `<p style="margin: 0 0 10px; font-family: ${font}; font-size: 15px; color: #2D2118;">${i.was ? `<span style="text-decoration: line-through; color: #8A7864; font-size: 13px;">${escapeHtml(i.was)}</span> ` : ''}<strong style="color: ${BRAND}; font-size: 17px;">${escapeHtml(i.price)}</strong> <span style="font-size: 12px; color: #8A7864;">per person</span></p>` : ''}
                          ${seats ? `<p style="margin: 0 0 12px; font-family: ${font}; font-size: 12px; font-weight: 700; color: #B45309;">${escapeHtml(seats)}</p>` : ''}
                          <a href="${escapeHtml(i.url)}" style="display: inline-block; background-color: ${BRAND}; color: #FFFFFF; font-family: ${font}; font-size: 14px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 8px;">View trip details</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light only">
<title>${escapeHtml(tripsEmailSubject(items))}</title>
<style>
  body, table, td, a { -webkit-text-size-adjust: 100%; }
  img { border: 0; outline: none; text-decoration: none; }
  body { margin: 0; padding: 0; width: 100% !important; }
  @media only screen and (max-width: 600px) {
    .email-container { width: 100% !important; }
    .mobile-padding { padding-left: 16px !important; padding-right: 16px !important; }
  }
</style>
</head>
<body style="margin: 0; padding: 0; background-color: #F2EBE0;">
<center style="width: 100%; background-color: #F2EBE0;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #F2EBE0;">
    <tr>
      <td align="center" style="padding: 28px 12px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" class="email-container" style="width: 600px; max-width: 600px;">
          <tr>
            <td style="background-color: #FFFFFF; border-radius: 16px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td align="center" style="padding: 28px 32px 8px;">
                    <img src="${escapeHtml(logo)}" width="${t.logoWidth}" alt="Ulaa" style="display: block; width: ${t.logoWidth}px; max-width: ${t.logoWidth}px; height: auto;">
                  </td>
                </tr>
                <tr>
                  <td class="mobile-padding" style="padding: 18px 32px 20px;">
                    <p style="margin: 0 0 14px; font-family: ${font}; font-size: 15px; line-height: 1.6; color: #2D2118;">${hi ? `Hi ${escapeHtml(hi)},` : 'Hi,'}</p>
                    ${noteHtml}
                    <p style="margin: 0; font-family: ${font}; font-size: 15px; line-height: 1.6; color: #2D2118;">${items.length === 1 ? 'Here are the details of our upcoming trip.' : 'Here are our upcoming trips. Seats fill up quickly, so have a look and pick the one you like.'}</p>
                  </td>
                </tr>
${cards}
                <tr>
                  <td align="center" class="mobile-padding" style="padding: 6px 32px 30px;">
                    <a href="${SITE_ORIGIN}/trips" style="display: inline-block; font-family: ${font}; font-size: 14px; font-weight: 700; color: ${BRAND}; text-decoration: none; border: 2px solid ${BRAND}; padding: 9px 20px; border-radius: 8px;">See all trips</a>
                    <a href="${escapeHtml(getWhatsAppLink(WHATSAPP_NUMBER))}" style="display: inline-block; font-family: ${font}; font-size: 14px; font-weight: 700; color: #FFFFFF; background-color: #16A34A; text-decoration: none; padding: 11px 20px; border-radius: 8px; margin-left: 6px;">Chat on WhatsApp</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding: 16px 8px 0;">
              <p style="margin: 0; font-family: ${font}; font-size: 12px; line-height: 1.5; color: #8A7864;">You are receiving this because you signed in on ${SITE_ORIGIN.replace(/^https?:\/\//, '')}.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</center>
</body>
</html>`;
}

/** Sends the trips email through the same `send-booking-email` function the booking confirmations use (admins only). */
export async function sendTripsEmail(to: string, subject: string, html: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('send-booking-email', { body: { to, subject, html } });
  if (error) throw new Error(await describeEmailError(error));
  if (data?.error) throw new Error(typeof data.error === 'string' ? data.error : 'Failed to send email');
}
