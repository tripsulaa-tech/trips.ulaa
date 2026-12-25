import type { UpcomingTrip } from '../types/types-index';
import { SITE_ORIGIN } from '../constants/site';
import { formatDateRange, formatPrice, getActivePrice } from './utils-index';
import { PARENTS_TRIP_ID } from './parentsInfo';

const longDate = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export const TEMPLATE_FIELDS = ['name', 'trip', 'dates', 'price', 'normal_price', 'reserve', 'balance', 'deadline', 'link'] as const;

/** Fills {name}, {price} and so on in a saved template. A detail with no value stays as typed, so it is noticed before sending. */
export function fillTemplate(body: string, trip: UpcomingTrip | undefined, fullName: string, tripTitle: string): string {
  const values: Partial<Record<string, string>> = { name: fullName.trim().split(/\s+/)[0], trip: tripTitle, ...(trip && templateValues(trip)) };
  return body.replace(/\{(\w+)\}/g, (token, key: string) => values[key] || token);
}

function templateValues(trip: UpcomingTrip): Record<string, string> {
  const early = [trip.early_bird_price, trip.early_bird_deadline] as const;
  const now = getActivePrice(trip.price, ...early, trip.special_offer_price, trip.special_offer_date, trip.special_offer_end_date, trip.early_bird_seats, trip.early_bird_seats_taken);
  const end = now.isSpecialOffer ? trip.special_offer_end_date || trip.special_offer_date
    : now.isEarlyBird && now.earlyBirdSeatsLeft === null ? trip.early_bird_deadline : null;
  const money = (n?: number | null) => (n != null ? formatPrice(n) : '');
  return {
    dates: formatDateRange(trip.start_date, trip.end_date),
    link: `${SITE_ORIGIN}/trips/${trip.slug}`,
    price: money(now.activePrice),
    normal_price: money(trip.price),
    reserve: money(trip.advance_amount),
    balance: trip.advance_amount != null && now.activePrice != null ? money(now.activePrice - trip.advance_amount) : '',
    deadline: end ? longDate(end) : '',
  };
}

/** Ready-to-send Sales Desk messages. Prices come from the trip, so an ended sale is never quoted. Never mention seats booked. */
export function whatsAppTemplates(trip: UpcomingTrip, fullName: string): { label: string; text: string }[] {
  const name = fullName.trim().split(/\s+/)[0];
  const hi = `Hi ${name} ma'am,`;
  const dates = formatDateRange(trip.start_date, trip.end_date);
  const link = `${SITE_ORIGIN}/trips/${trip.slug}`;
  const early = [trip.early_bird_price, trip.early_bird_deadline] as const;
  const seats = [trip.early_bird_seats, trip.early_bird_seats_taken] as const;
  const now = getActivePrice(trip.price, ...early, trip.special_offer_price, trip.special_offer_date, trip.special_offer_end_date, ...seats);
  const price = now.activePrice != null ? formatPrice(now.activePrice) : '';
  const offerEnd = now.isSpecialOffer ? trip.special_offer_end_date || trip.special_offer_date
    : now.isEarlyBird && now.earlyBirdSeatsLeft === null ? trip.early_bird_deadline : null;
  const deadline = offerEnd ? longDate(offerEnd) : '';
  const offer = now.isSpecialOffer ? (offerEnd?.startsWith('2027-01-01') ? 'Christmas sale' : 'Special offer') : now.isEarlyBird ? 'Early bird' : '';
  const after = now.isSpecialOffer ? getActivePrice(trip.price, ...early, null, null, null, ...seats).activePrice : trip.price;
  const next = offer && after != null && after !== now.activePrice ? formatPrice(after) : '';
  const reserve = trip.advance_amount != null ? formatPrice(trip.advance_amount) : '';
  const balance = reserve && now.activePrice != null ? formatPrice(now.activePrice - (trip.advance_amount as number)) : '';
  const join = (...lines: (string | false)[]) => lines.filter(Boolean).join('\n\n');

  const list = [
    { label: 'Details', text: join(`${hi} thanks for your interest in our ${trip.title} girls-only trip 💛`,
      `Dates: ${dates}`, !!trip.destination && `Places: ${trip.destination}`, `Full itinerary: ${link}`,
      'May I know, are you planning solo or with a friend?') },
    { label: 'Price', text: join(`${hi} sharing the price details`,
      !!price && (offer ? `${offer}: ${price} per person${trip.price && trip.price !== now.activePrice ? ` (normal ${formatPrice(trip.price)})` : ''}` : `Price: ${price} per person`),
      !!reserve && `Reserve your seat: ${reserve}, balance ${balance}`,
      !!deadline && `Offer ends ${deadline}`,
      `Flights are not included. You can see everything that is included here: ${link}`,
      'Shall I check if the dates work for you?') },
    { label: 'Reminder', text: join(`${hi} gentle reminder`,
      !!price && (deadline ? `${offer} price ${price} ends ${deadline}${next ? `, after that ${next}` : ''}` : `Current price: ${price} per person`),
      !!reserve && `Reserve is only ${reserve}`,
      "Shall I keep a seat for you, or is something holding you back? Tell me, I'll help.") },
    { label: 'Tamil', text: join(`Vanakkam ${name} ma'am, ${trip.title} girls-only trip details share panren`,
      `Dates: ${dates}`,
      !!price && `${offer ? `${offer} price` : 'Price'} ${price}${reserve ? `, reserve ${reserve} mattum` : ''}`,
      !!deadline && `Offer ${deadline} mudiyudhu`, link,
      'Neenga solo va varuveenga, illa friend oda va?') },
  ];
  if (trip.id === PARENTS_TRIP_ID) list.splice(2, 0, { label: 'Parents note', text: join(`${hi} many girls share this with family first`,
    `Sending our parents info note with stay, host, safety and contact details: ${link}#parents`,
    "Please forward it, and I'm happy to speak with them directly.",
    'Would a short call with family help?') });
  return list;
}
