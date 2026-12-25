import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  MapPin,
  Calendar,
  Clock,
  ArrowRight,
  CalendarPlus,
  ShareNetwork as Share2,
  Timer,
  Fire,
  
  CaretRight,
  Gift,
  Hourglass,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { Link, useNavigate } from 'react-router-dom';
import type { UpcomingTrip, TripCardFeatureTag } from '../../types/types-index';
import { formatDateRange, formatDate, formatPrice, getActivePrice, earlyBirdSeatsLabel, getStrikeThroughPrice, publicSeatsLeft, PLACEHOLDER_IMAGE, formatDestinationDotsCompact, daysUntil, specialOfferDaysLeft, formatDuration } from '../../utils/utils-index';
import { addToCalendar } from '../../utils/calendar';
import { withBasicPricing } from '../../utils/tripOptions';
import { getTripHighlightIcon, suggestTripHighlightIcons } from '../../constants/tripHighlightIcons';
import type { TripHighlightIconType } from '../../constants/tripHighlightIcons';
import Button from './Button';
import TripCardCover from './TripCardCover';
import TripPhaseBadge from './TripPhaseBadge';
import { tripPhase, isBookingClosed } from '../../utils/tripPhase';
import { getEarlyBirdSeatsOffer } from './earlyBirdSeatsOffer';
import BottomSheet from './BottomSheet';
import { useLongPress } from './useLongPress';
import { useToast } from './useToast';
import { WHATSAPP_NUMBER } from '../../constants/site';
import { getWhatsAppLink } from '../../utils/utils-index';

interface TripCardProps {
  trip: UpcomingTrip;
  index?: number;
  /** Home page card: shorter image with a duration tab, and no location, feature tags or reserve strip. */
  compact?: boolean;
}

// Plump rounded-md shield with a solid white checkmark — matches the "Reserve
// your spot" badge reference design more closely than the angular Phosphor
// ShieldCheck glyph. The checkmark is a real white stroke (not a knockout),
// so it stays crisp regardless of the badge's background color.
function ReserveShieldIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M11.484 2.17a.75.75 0 0 1 1.032 0 11.209 11.209 0 0 0 7.877 3.08.75.75 0 0 1 .722.515 12.74 12.74 0 0 1 .635 3.985c0 5.942-4.064 10.933-9.563 12.348a.749.749 0 0 1-.374 0C6.314 20.683 2.25 15.692 2.25 9.75c0-1.39.223-2.73.635-3.985a.75.75 0 0 1 .722-.516l.143.001c2.996 0 5.718-1.17 7.734-3.08Z"
        fill="currentColor"
      />
      <path
        d="M8.75 12.6l2.15 2.15 4.35-4.85"
        stroke="white"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Common trip-card tag labels (Travelers, Girls-Only, Luxury Stays, etc.)
// get a specific, correct icon here first — the generic keyword search in
// suggestTripHighlightIcons is tuned for free-text highlight-card headings
// and can pick a loosely-related icon (e.g. "heart" for "Girls-Only")
// instead of the more literal one (the venus/female symbol). Falls through
// to the generic suggestion, then to nothing, so a tag never renders a
// broken icon. Returns a per-icon color — the venus symbol renders in
// the same brand brown as the other tags, along with the
// brand primary color. Always outline weight: a solid-filled glyph next to
// small 12px text reads heavy/clip-arty at this size, and outline keeps
// the row visually quiet next to the bolder Early Bird/Reserve badges
// above it.
function resolveFeatureTagIcon(label: string, iconKey: string): { Icon: TripHighlightIconType; colorClass: string } | undefined {
  const stored = getTripHighlightIcon(iconKey);
  if (stored) {
    if (stored.key === 'venus') return { Icon: stored.Icon, colorClass: 'text-primary' };
    return { Icon: stored.Icon, colorClass: 'text-primary' };
  }

  const l = label.toLowerCase();
  if (/girl|women|ladies|female/.test(l)) {
    const venus = getTripHighlightIcon('venus');
    if (venus) return { Icon: venus.Icon, colorClass: 'text-primary' };
  }
  const explicitKey =
    /luxury|premium|5-star|five-star|deluxe/.test(l) ? 'crown' :
    /travel|traveler|traveller|people|group|squad|guest/.test(l) ? 'users' :
    /age/.test(l) ? 'user-check' :
    /duration|day|night/.test(l) ? 'clock' :
    /place|destination|stop/.test(l) ? 'map-pin' :
    null;
  const explicit = explicitKey ? getTripHighlightIcon(explicitKey) : undefined;
  if (explicit) return { Icon: explicit.Icon, colorClass: 'text-primary' };

  const suggestion = suggestTripHighlightIcons(label, 1)[0];
  return suggestion ? { Icon: suggestion.Icon, colorClass: 'text-primary' } : undefined;
}

export default function TripCard({ trip, index = 0, compact = false }: TripCardProps) {
  // Press and hold a card (phones) for quick actions: open, share, calendar, ask on WhatsApp.
  const [quickOpen, setQuickOpen] = useState(false);
  const press = useLongPress(() => setQuickOpen(true));
  const navigate = useNavigate();
  const toast = useToast();
  const shareTrip = () => {
    const url = `${window.location.origin}/trips/${trip.slug}`;
    if (navigator.share) { void navigator.share({ title: trip.title, url }).catch(() => { /* cancelled */ }); return; }
    void navigator.clipboard?.writeText(url).then(() => toast.success('Link copied'), () => toast.error("Couldn't copy the link"));
  };
  // Seat-limited early bird ("first N travellers", set per trip by the admin):
  // drives the badge, the seats strip and the strike-through price below. The
  // heads-up popup itself lives on the trip details page, not on this card.
  const earlyBirdOffer = trip.status === 'coming_soon' ? null : getEarlyBirdSeatsOffer(trip);
  // Coming Soon trips (Admin → Upcoming Trips → Add/Edit Trip → Publish
  // tab) intentionally show only the cover image + title on the public
  // site — no price, dates, seats, or booking CTA — while the rest of the
  // trip's content is still being filled in. Renders as its own simple
  // teaser instead of reusing the full card below, since almost every
  // field that card shows (price, dates, seats, share/calendar actions)
  // doesn't apply yet.
  if (trip.status === 'coming_soon') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05, duration: 0.3 }}
        className="group bg-white rounded-2xl border border-background-warm shadow-warm hover:shadow-warm-lg transition-all duration-300 h-full flex flex-col overflow-hidden"
      >
        <Link to={`/trips/${trip.slug}`} className={`relative ${compact ? 'h-44 md:h-48' : 'h-56 md:h-64'} overflow-hidden block`}>
          <div className="w-full h-full transition-transform duration-700 group-hover:scale-110">
            <TripCardCover src={trip.cover_image || PLACEHOLDER_IMAGE} alt={trip.title} crop={trip.cover_image_crop} />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-dark/60 via-transparent to-transparent" />
          <div className="absolute top-4 left-4">
            <span className="bg-gold-700 text-white text-xs font-button font-semibold px-3 py-1 rounded-md">
              Coming Soon
            </span>
          </div>
        </Link>
        <div className="p-5 flex-1 flex flex-col">
          <h3 className="font-display text-xl font-bold text-dark mb-3 line-clamp-2">
            {trip.title}
          </h3>
          <Link to={`/trips/${trip.slug}`} className="mt-auto">
            <Button variant="outline" size="sm" fullWidth>
              Coming Soon
            </Button>
          </Link>
        </div>
      </motion.div>
    );
  }

  const remaining = publicSeatsLeft(trip.total_seats, trip.seats_booked, trip.waitlist_reserved || 0);
  const isAlmostFull = !!trip.filling_fast && remaining > 0;
  const isFull = remaining === 0;
  // A trip that has reached its start date ("Leaves today" / "Happening now") is no longer bookable:
  // the card shows its status instead of price, seats and offers.
  const phase = tripPhase(trip);
  const closed = isBookingClosed(phase);
  // Trips with packages show the first package's (Basic) price on the card;
  // Premium etc. are picked on the trip page / booking form.
  const priced = withBasicPricing(trip);
  const { activePrice, isEarlyBird, isSpecialOffer } = getActivePrice(priced.price, priced.early_bird_price, priced.early_bird_deadline, priced.special_offer_price, priced.special_offer_date, priced.special_offer_end_date, priced.early_bird_seats, priced.early_bird_seats_taken);
  const earlySeatsLabel = isEarlyBird ? earlyBirdSeatsLabel(priced) : null;
  const strikeThroughPrice = getStrikeThroughPrice(activePrice, priced.price, isEarlyBird, trip.strike_through_price, isSpecialOffer);
  // Save = strikeThroughPrice - activePrice (marketing "was ₹X" price vs
  // what they pay). PLUS OFFER = trip.price - activePrice (actual regular
  // price vs what they pay) — these coincide unless strike_through_price
  // was set explicitly above the regular price, so the pink badge only
  // renders when it says something the green one doesn't. Same logic as
  // SpecialOfferPopupCard.
  const saveAmount = strikeThroughPrice != null && activePrice != null
    ? strikeThroughPrice - activePrice
    : null;
  const plusOfferAmount = priced.price != null && activePrice != null
    ? priced.price - activePrice
    : null;
  // Admin's "hide special-offer promo" quick action (Admin → Upcoming
  // Trips) silences the border/badges below without touching the price
  // itself — special_offer_price still applies via isSpecialOffer above,
  // it just does so quietly. See add_trip_hide_special_offer_promo.sql.
  const showSpecialOfferPromo = isSpecialOffer && !trip.hide_special_offer_promo && !closed;
  // PLUS OFFER only makes sense as part of a live special offer, so it's
  // gated on showSpecialOfferPromo too — same on/off switch as the other
  // special-offer promo elements below.
  const showPlusOffer = showSpecialOfferPromo && plusOfferAmount != null && plusOfferAmount > 0 && plusOfferAmount !== saveAmount;
  // Days left before the live special offer disappears — powers the
  // urgency line below the price (mirrors the Early Bird countdown), so a
  // shopper sees exactly how much runway they have to book instead of a
  // silent "why is this discounted" offer.
  const specialOfferDaysRemaining = trip.special_offer_date ? specialOfferDaysLeft(trip.special_offer_date, trip.special_offer_end_date) : 0;

  // Admin-set marketing tags (Admin → Add/Edit Trip → Overview & Itinerary)
  // take priority; falling back to tags built from real trip data keeps
  // every trip's card useful even before an admin fills in custom copy.
  const destinationCount = trip.destination.split(',').map(s => s.trim()).filter(Boolean).length;
  const fallbackFeatureTags: TripCardFeatureTag[] = [
    { icon: 'users', label: !closed && isFull ? 'Full' : !closed && isAlmostFull ? 'Filling fast' : `${trip.total_seats}`, sublabel: 'Travelers' },
    { icon: 'clock', label: formatDuration(trip.duration), sublabel: 'Duration' },
    { icon: 'map-pin', label: String(destinationCount), sublabel: destinationCount === 1 ? 'Place' : 'Places' },
  ];
  const featureTags = trip.card_feature_tags && trip.card_feature_tags.length > 0
    ? trip.card_feature_tags.slice(0, 4)
    : fallbackFeatureTags;

  return (
    // A card with a running special offer gets a red and silver rim, whatever the site theme.
    // When the offer ends or is removed, it is a plain card again.
    <div {...press} className={`[-webkit-touch-callout:none] ${showSpecialOfferPromo ? `offer-card-border p-[3px] rounded-2xl shadow-warm-lg` : ''}`}>
      <BottomSheet open={quickOpen} onClose={() => setQuickOpen(false)} title={trip.title}>
        <div className="space-y-1 pb-1">
          {([
            { label: 'Open trip', icon: <ArrowRight size={20} aria-hidden="true" />, run: () => navigate(`/trips/${trip.slug}`) },
            { label: 'Share trip', icon: <Share2 size={20} aria-hidden="true" />, run: shareTrip },
            { label: 'Add to calendar', icon: <CalendarPlus size={20} aria-hidden="true" />, run: () => addToCalendar(trip) },
            { label: 'Ask us on WhatsApp', icon: <WhatsappLogo size={20} aria-hidden="true" />, run: () => window.open(getWhatsAppLink(WHATSAPP_NUMBER, `Hi! I'd like to know more about ${trip.title}.`), '_blank', 'noopener,noreferrer') },
          ]).map((a) => (
            <button key={a.label} type="button" onClick={() => { setQuickOpen(false); a.run(); }} className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-dark active:bg-background-warm">
              <span className="text-primary">{a.icon}</span>{a.label}
            </button>
          ))}
        </div>
      </BottomSheet>
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05, duration: 0.3 }}
        className={`group bg-white rounded-2xl ${showSpecialOfferPromo ? '' : 'border border-background-warm'} shadow-warm hover:shadow-warm-lg transition-all duration-300 flex flex-col overflow-hidden`}
      >
      {/* Image */}
      <Link to={`/trips/${trip.slug}`} className={`relative ${compact ? 'h-44 md:h-48' : 'h-56 md:h-64'} overflow-hidden block`}>
        {/*
          The hover-zoom (group-hover:scale-110) lives on this wrapper div
          rather than the <img> itself, because the saved cover_image_crop
          (see CoverImageCrop in types-index.ts) applies its own zoom via an
          inline transform on the <img> — an inline style would otherwise
          override the Tailwind hover transform outright. Keeping them on
          separate elements lets both scales apply together.
        */}
        <div className="w-full h-full transition-transform duration-700 group-hover:scale-110">
          <TripCardCover src={trip.cover_image || PLACEHOLDER_IMAGE} alt={trip.destination} crop={trip.cover_image_crop} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-dark/60 via-transparent to-transparent" />

        {/* Badges */}
        <div className="absolute top-4 left-4 flex items-start gap-2">
          {closed ? (
            <TripPhaseBadge phase={phase} />
          ) : isFull ? (
            <span className="bg-danger-bg0 text-white text-xs font-button font-semibold px-3 py-1 rounded-md">
              Sold Out
            </span>
          ) : isAlmostFull ? (
            <span className="offer-gradient-shift text-white text-xs font-button font-semibold px-3 py-1 rounded-md shadow-warm-lg ring-1 ring-inset ring-white/15">
              Filling fast
            </span>
          ) : null}
          {closed ? null : showSpecialOfferPromo && (trip.special_offer_name || trip.special_offer_date) ? (
            <span className="offer-badge-gradient-shift inline-flex items-center gap-1 text-white text-meta font-button font-bold uppercase tracking-wide px-2 py-1 rounded-md shadow-warm-lg ring-1 ring-inset ring-white/15">
              {trip.special_offer_name || 'Special offer'}
            </span>
          ) : isEarlyBird && (
            <span className="offer-gradient-shift inline-flex items-center max-w-[70vw] gap-1.5 text-white text-xs font-button font-bold uppercase tracking-wide px-3 py-1.5 rounded-md shadow-warm-lg ring-1 ring-inset ring-white/15">
              <Fire size={14} weight="fill" className="text-yellow-300" />
              <span className="leading-tight">
                Early Bird{earlyBirdOffer ? ' · Limited seats' : ''}
              </span>
            </span>
          )}
        </div>

        {/* Share + Add to calendar */}
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const url = `${window.location.origin}/trips/${trip.slug}`;
              navigator.share?.({ title: trip.title, url });
            }}
            aria-label="Share this trip"
            title="Share this trip"
            className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] h-9 w-9 flex items-center justify-center rounded-full bg-white text-dark shadow-warm hover:bg-primary hover:text-white transition-all"
          >
            <Share2 size={16} />
          </button>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); addToCalendar(trip); }}
            aria-label="Add to calendar"
            title="Add to calendar"
            className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] h-9 w-9 flex items-center justify-center rounded-full bg-white text-dark shadow-warm hover:bg-primary hover:text-white transition-all"
          >
            <CalendarPlus size={16} />
          </button>
        </div>

        {/* Destination overlay — kept to a single line; formatDestinationDotsCompact
            folds anything past the fitted destinations into a trailing "+N". */}
        {compact ? (
          // White tab cut into the bottom of the photo, sloping down on the right.
          <div className="absolute bottom-0 left-0 flex h-8">
            <span className="flex items-center gap-1.5 bg-white pl-5 pr-1 pt-1 text-xs font-medium text-dark-muted whitespace-nowrap">
              <Hourglass size={13} className="text-primary shrink-0" aria-hidden="true" />
              {formatDuration(trip.duration)}
            </span>
            <svg viewBox="0 0 40 32" preserveAspectRatio="none" className="h-full w-10 fill-white" aria-hidden="true">
              <path d="M0 0C20 0 20 32 40 32H0Z" />
            </svg>
          </div>
        ) : (
        <div className="absolute bottom-4 left-4 right-4">
          <div className="inline-flex items-center gap-1.5 bg-white text-dark text-xs font-button font-semibold px-3 py-1.5 rounded-md shadow-warm max-w-full">
            <MapPin size={13} className="text-primary shrink-0" />
            {/* Wider screens give the pill more room, so it can name more stops
                before folding the rest into "+N". */}
            <span className="truncate xl:hidden">{formatDestinationDotsCompact(trip.destination)}</span>
            <span className="hidden truncate xl:inline">{formatDestinationDotsCompact(trip.destination, 52)}</span>
          </div>
        </div>
        )}
      </Link>

      {/* Content */}
      <div className={`p-5 ${compact ? 'pt-3' : ''} flex-1 flex flex-col`}>
        <div className="flex-1">
          <h3 className="font-display text-xl font-bold text-dark mb-2 line-clamp-2">
            {trip.title}
          </h3>
          <div className="w-9 h-[3px] bg-primary rounded-full mb-3" />

          <div className="flex items-center gap-3 mb-3 text-xs sm:text-sm text-dark-muted">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Calendar size={13} className="text-primary shrink-0" />
              <span>{formatDateRange(trip.start_date, trip.end_date)}</span>
            </div>
            {!compact && (
              <>
                <span className="text-background-warm">|</span>
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <Clock size={13} className="text-primary shrink-0" />
                  <span>{formatDuration(trip.duration)}</span>
                </div>
              </>
            )}
          </div>

          {!closed && activePrice != null && (
            <div className="mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-2xl font-bold text-primary">{formatPrice(activePrice)}</span>
                <span className="text-xs font-medium text-dark-muted">/person</span>
                {strikeThroughPrice != null && (
                  <span className="text-dark-muted line-through text-sm">{formatPrice(strikeThroughPrice)}</span>
                )}
                {/* Normal cards (no live PLUS OFFER): Save stays inline on
                    the price row, same as before. */}
                {!showPlusOffer && saveAmount != null && (
                  <span className="bg-success-bg border border-success-border text-success-fg text-meta font-button font-medium px-2 py-0.5 rounded-md whitespace-nowrap">
                    Save {formatPrice(saveAmount)}
                  </span>
                )}
              </div>
              {/* Only when a PLUS OFFER is live does Save drop to its own
                  row below, alongside it — the two badges then share a
                  divider. */}
              {showPlusOffer && saveAmount != null && (
                <div className="flex items-center gap-2 flex-wrap mt-1.5">
                  <span className="bg-success-bg border border-success-border text-success-fg text-meta font-button font-medium px-2 py-0.5 rounded-md whitespace-nowrap">
                    Save {formatPrice(saveAmount)}
                  </span>
                  <span className="text-dark/70">|</span>
                  <span className="inline-flex items-center gap-1 bg-danger-bg border border-danger-border text-danger-fg text-meta font-button font-bold px-2 py-0.5 rounded-md whitespace-nowrap">
                    <Gift size={12} weight="fill" className="shrink-0" />
                    PLUS {formatPrice(plusOfferAmount as number)} OFFER
                  </span>
                </div>
              )}
              {showSpecialOfferPromo && trip.special_offer_date && (
                <p className="mt-1 text-xs font-semibold text-danger-fg">
                  Offer ends {formatDate(trip.special_offer_end_date || trip.special_offer_date, { day: 'numeric', month: 'short' })} · {specialOfferDaysRemaining <= 1 ? 'last day' : `${specialOfferDaysRemaining} days left`}
                </p>
              )}
            </div>
          )}

          {/* Feature tag row: admin-set marketing tags when configured
              (e.g. "Girls-Only"), else auto-generated from real trip data —
              see featureTags above. When a tag has no valid stored icon key
              (or one no longer in the library), suggestTripHighlightIcons
              infers a sensible icon from the label text itself so the row
              never renders without icons. Each tag sits in its own tinted
              chip with the icon in a small white "badge" square — the same
              boxed-icon-on-tint pattern as the Reserve-your-spot strip
              below, rather than a bare column grid with divider rules, so
              the two rows read as one consistent card language instead of
              two different UI kits stacked on top of each other. */}
          {!compact && (
          <div className="flex items-stretch gap-1.5 mb-3">
            {featureTags.slice(0, 3).map((tag, i) => {
              const resolved = resolveFeatureTagIcon(tag.label, tag.icon);
              const TagIcon = resolved?.Icon;
              return (
                <div
                  key={i}
                  className="flex-1 min-w-0 min-h-9 flex items-center gap-1 bg-background-warm/70 rounded-lg px-1.5 py-1"
                >
                  {TagIcon && (
                    <span className={`shrink-0 inline-flex items-center justify-center w-4 h-6 ${resolved.colorClass}`}>
                      <TagIcon size={13} weight="regular" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 text-meta font-semibold text-dark leading-tight line-clamp-2 break-words">{tag.label}</span>
                </div>
              );
            })}
          </div>
          )}

          {!compact && !closed && activePrice != null && trip.advance_amount != null && (
            <Link
              to={isFull ? `/trips/${trip.slug}` : `/trips/${trip.slug}?book=1`}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-2 bg-success-bg border border-success-border rounded-lg px-3 py-2 mb-3 hover:bg-success-border/50 hover:border-success-border transition-colors"
            >
              <ReserveShieldIcon className="w-[26px] h-[26px] text-success-fg shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-success-fg text-xs font-button font-semibold leading-tight">
                  Reserve your spot from {formatPrice(trip.advance_amount)}
                </p>
                <p className="text-dark text-meta leading-tight mt-0.5">
                  Secure your trip with a small advance
                </p>
              </div>
              <CaretRight size={16} className="text-success-fg shrink-0" />
            </Link>
          )}

          {/* A live special offer shows its end date under the price, so no strip here. */}
          {closed || (showSpecialOfferPromo && trip.special_offer_date) ? null : isEarlyBird && !(earlySeatsLabel && earlyBirdOffer) && trip.early_bird_deadline && (
            // (The "Only N exclusive Early-bird seats" strip is intentionally not
            // shown on cards; this plain countdown only renders for date-based offers.)
            <div className="offer-gradient-shift flex items-center gap-1.5 rounded-lg px-3 py-2 mb-5 shadow-warm-lg ring-1 ring-inset ring-white/15">
              <Timer size={14} className="text-white shrink-0" />
              <p className="text-white text-meta leading-tight">
                Early bird ends in{' '}
                <span className="font-bold">
                  {daysUntil(trip.early_bird_deadline)} {daysUntil(trip.early_bird_deadline) === 1 ? 'day' : 'days'}
                </span>{' '}
                ({formatDate(trip.early_bird_deadline, { day: 'numeric', month: 'short', year: 'numeric' })})
              </p>
            </div>
          )}
        </div>

        <Link to={`/trips/${trip.slug}`}>
          <Button
            variant={closed || isFull ? 'outline' : 'primary'}
            size="sm"
            fullWidth
            className="group/btn"
          >
            {closed ? 'View Trip' : isFull ? 'Join Waitlist' : 'Explore Trip'}
            <ArrowRight size={14} className="transition-transform group-hover/btn:translate-x-1" />
          </Button>
        </Link>
      </div>
      </motion.div>
    </div>
  );
}