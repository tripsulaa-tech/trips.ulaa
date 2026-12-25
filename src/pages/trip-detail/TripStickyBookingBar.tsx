import Button from '../../components/ui/Button';
import type { UpcomingTrip, ButtonLabelsConfig } from '../../types/types-index';
import { formatPrice } from '../../utils/utils-index';
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Fire } from '@phosphor-icons/react';

interface TripStickyBookingBarProps {
  trip: UpcomingTrip;
  buttonLabels: ButtonLabelsConfig;
  activePrice: number | null | undefined;
  strikeThroughPrice: number | null | undefined;
  isEarlyBird: boolean;
  isSpecialOffer: boolean;
  isFull: boolean;
  isAlmostFull: boolean;
  remaining: number;
  onBook: () => void;
}

export default function TripStickyBookingBar({
  trip,
  buttonLabels,
  activePrice,
  strikeThroughPrice,
  isEarlyBird,
  isSpecialOffer,
  isFull,
  isAlmostFull,
  onBook,
}: TripStickyBookingBarProps) {
  // The countdown card's plane flies along this button once and lands; after
  // that the button keeps a flash-and-wipe going (see TripCountdownCard).
  const reduceMotion = useReducedMotion();
  const [planeLanded, setPlaneLanded] = useState(false);
  useEffect(() => {
    const onLanded = (e: Event) => setPlaneLanded(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener('ulaa:plane-landed', onLanded);
    return () => window.removeEventListener('ulaa:plane-landed', onLanded);
  }, []);
  const animateButton = planeLanded && !reduceMotion;

  // Save = strikeThroughPrice - activePrice (the marketing "was ₹X" price vs what they pay).
  const saveAmount = strikeThroughPrice != null && activePrice != null
    ? strikeThroughPrice - activePrice
    : null;

  // A live special offer with a saving reads "Flat ₹X off" (badge) "· Ends 1st Jan", from the trip's offer settings.
  const showOfferLine = isSpecialOffer && saveAmount != null && saveAmount > 0;
  let offerEnd: string | null = null;
  if (trip.special_offer_end_date) {
    const end = new Date(`${trip.special_offer_end_date.slice(0, 10)}T00:00:00`);
    const day = end.getDate();
    const suffix = day % 100 >= 11 && day % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][day % 10] ?? 'th';
    offerEnd = `${day}${suffix} ${end.toLocaleDateString('en-GB', { month: 'short' })}`;
  }

  // Tell the rest of the page how tall this bar is (--sticky-bar-lift on <body>), so the floating
  // WhatsApp / back-to-top buttons ride above it and the page end leaves room for it (see Layout).
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const publish = () => document.body.style.setProperty('--sticky-bar-lift', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => { ro.disconnect(); document.body.style.removeProperty('--sticky-bar-lift'); };
  }, []);

  return (
    // Phones and tablets. A floating card that matches the bottom nav pill: it rides just above the nav, and when
    // the nav slides away on scroll-down (body.nav-hidden) it settles at the bottom, with the same timing.
    // The wrapper ignores touches so only the card itself is tappable. It is kept slim (two short lines) and always
    // stays on screen: it rides above the nav and settles at the bottom when the nav slides away on scroll-down.
    <div className="pointer-events-none lg:hidden fixed inset-x-0 z-50 px-4 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+4.25rem)] [body.nav-hidden_&]:bottom-[max(env(safe-area-inset-bottom),0.75rem)] transition-[bottom] duration-300 ease-out">
    <div
      ref={barRef}
      data-sticky-booking-bar
      data-toast-avoid
      className="pointer-events-auto mx-auto max-w-md rounded-2xl bg-white border border-background-warm shadow-[0_8px_30px_rgba(61,32,16,0.18)] px-3 py-2"
    >
      <div className="flex items-center justify-between gap-2">
        {/* Left: the price on the first line; the offer name gets the second line in full, with the saving beside it */}
        <div className="min-w-0 flex-1">
          {activePrice != null ? (
            <>
              <div className="flex items-baseline gap-1.5 whitespace-nowrap overflow-hidden">
                <span className="font-display text-lg font-bold leading-none text-dark">{formatPrice(activePrice)}</span>
                {strikeThroughPrice != null && <span className="text-dark-muted line-through text-meta">{formatPrice(strikeThroughPrice)}</span>}
              </div>
              <div className="mt-1 flex min-w-0 items-center gap-1.5">
                {showOfferLine ? null : isSpecialOffer ? (
                  <span className="offer-badge-gradient-shift inline-flex min-w-0 items-center gap-1 text-white text-meta font-button font-bold px-1.5 py-px rounded-md">
                    <span className="whitespace-nowrap">{trip.special_offer_name || 'Special Offer'}</span>
                  </span>
                ) : isEarlyBird && (
                  <span className="offer-gradient-shift inline-flex items-center gap-1 text-white text-meta font-button font-bold px-1.5 py-px rounded-md shrink-0 whitespace-nowrap">
                    <Fire size={10} weight="fill" className="text-yellow-300" />
                    Early Bird
                  </span>
                )}
                {saveAmount != null && saveAmount > 0 && (
                  <span className="bg-success-bg border border-success-border text-success-fg text-meta font-button font-semibold px-1.5 py-px rounded-md shrink-0 whitespace-nowrap">
                    {showOfferLine ? `Flat ${formatPrice(saveAmount)} off` : `Save ${formatPrice(saveAmount)}`}
                  </span>
                )}
                {showOfferLine && offerEnd && (
                  <span className="text-dark-muted text-meta shrink-0 whitespace-nowrap">· Ends {offerEnd}</span>
                )}
              </div>
            </>
          ) : (
            <span className="text-sm text-dark-muted">Enquire for pricing</span>
          )}
        </div>

        {/* Right: booking CTA */}
        <Button
          variant="primary"
          size="sm"
          onClick={onBook}
          className="relative overflow-hidden !rounded-lg !px-3 !py-1.5 shrink-0 flex flex-col items-center !gap-0 leading-tight"
        >
          {animateButton && (
            <>
              {/* The plane has just flown along the button. It leaves a flash
                  behind, then a slow wipe keeps going. */}
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-white"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.35, 0] }}
                transition={{ duration: 0.5 }}
              />
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-1/4 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                initial={{ left: '-30%' }}
                animate={{ left: '130%' }}
                transition={{ duration: 0.9, delay: 0.6, ease: 'easeInOut', repeat: Infinity, repeatDelay: 2.4 }}
              />
            </>
          )}
          <span className="relative text-sm font-bold whitespace-nowrap">
            {isFull ? buttonLabels.waitlistCta : !isSpecialOffer ? 'Enquire' : trip.advance_amount != null ? `Reserve ${formatPrice(trip.advance_amount)}` : buttonLabels.primaryCta}
          </span>
          {isAlmostFull && (
            <span className="relative text-meta font-normal text-white/85 mt-0.5">
              Filling fast
            </span>
          )}
        </Button>
      </div>
    </div>
    </div>
  );
}
