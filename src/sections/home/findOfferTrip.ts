import type { UpcomingTrip } from '../../types/types-index';
import { getActivePrice, publicSeatsLeft } from '../../utils/utils-index';
import { withBasicPricing } from '../../utils/tripOptions';

/** The first trip, in Admin's order, with a live and bookable special offer. Used by the popup and the banner. */
export function findOfferTrip(trips: UpcomingTrip[]): UpcomingTrip | undefined {
  return trips.find(t => {
    // Admin's "hide special-offer promo" switch opts a trip out.
    if (t.hide_special_offer_promo) return false;
    // Priced as the Basic (first) package when the trip has packages.
    const pt = withBasicPricing(t);
    const { isSpecialOffer } = getActivePrice(
      pt.price, pt.early_bird_price, pt.early_bird_deadline,
      pt.special_offer_price, pt.special_offer_date, pt.special_offer_end_date,
    );
    return isSpecialOffer && publicSeatsLeft(t.total_seats, t.seats_booked, t.waitlist_reserved || 0) > 0;
  });
}
