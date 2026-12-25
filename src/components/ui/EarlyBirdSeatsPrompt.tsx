import { createPortal } from 'react-dom';
import { Fire, ArrowRight, Lock, CheckCircle, Wallet } from '@phosphor-icons/react';
import Modal from './Modal';
import { formatPrice, EARLY_BIRD_COUNT_VISIBLE_AT_SEATS_LEFT } from '../../utils/utils-index';
import type { EarlyBirdSeatsOffer } from './earlyBirdSeatsOffer';

interface EarlyBirdSeatsPromptProps {
  isOpen: boolean;
  offer: EarlyBirdSeatsOffer | null;
  tripTitle?: string;
  advanceAmount?: number | null;
  /** Visitor accepted the heads-up — carry on to the trip page. */
  onContinue: () => void;
  /** X / backdrop / Escape — closes the banner and stays on the list. */
  onClose: () => void;
}

/** Small conversion-focused heads-up shown when someone clicks a trip card
 *  whose early-bird price is limited to the first N paid travellers. */
export default function EarlyBirdSeatsPrompt({ isOpen, offer, tripTitle, advanceAmount, onContinue, onClose }: EarlyBirdSeatsPromptProps) {
  if (!offer || typeof document === 'undefined') return null;
  const { seatsLeft, price, regularPrice } = offer;
  const saving = regularPrice != null ? regularPrice - price : 0;
  const hasAdvance = !!advanceAmount && advanceAmount > 0;
  const balance = hasAdvance ? Math.max(0, price - (advanceAmount as number)) : null;
  const fillingFast = seatsLeft <= EARLY_BIRD_COUNT_VISIBLE_AT_SEATS_LEFT;

  // Rendered into <body>: this lives inside a trip card, and the card's
  // transform/stacking context would otherwise let the sticky search bar and
  // navbar paint over the banner.
  return createPortal(
    <Modal isOpen={isOpen} onClose={onClose} size="sm" flush>
      <div>
        {/* Hero band */}
        <div className="offer-gradient-shift relative overflow-hidden px-5 sm:px-6 pt-8 pb-6 text-white text-center">
          <span className="pointer-events-none absolute -bottom-16 left-1/2 -translate-x-1/2 w-72 h-40 rounded-full bg-white/10 blur-2xl" />
          <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/20 ring-1 ring-inset ring-white/30 px-3 py-1 text-meta font-button font-bold uppercase tracking-widest">
            <Fire size={13} weight="fill" className="text-yellow-300" />
            Early bird · Limited seats
          </span>
          <h3 className="relative mt-3 font-display text-2xl sm:text-[26px] font-bold leading-tight">
            Limited early-bird seats<br className="hidden sm:block" /> at this price
          </h3>
          {tripTitle && (
            <p className="relative mt-1.5 text-xs text-white/95 line-clamp-1">{tripTitle}</p>
          )}
        </div>

        <div className="px-5 sm:px-6 pt-5 pb-5 sm:pb-6">
          {fillingFast && (
            <p className="text-center text-sm font-button font-semibold text-danger-fg">Filling fast</p>
          )}

          {/* Price */}
          <div className={`${fillingFast ? 'mt-4' : ''} rounded-lg bg-background border border-background-warm px-4 py-3.5 text-center`}>
            <div className="flex items-baseline justify-center gap-2.5 flex-wrap">
              <span className="font-display text-4xl font-bold text-primary leading-none">{formatPrice(price)}</span>
              {regularPrice != null && (
                <span className="text-base text-dark-muted line-through">{formatPrice(regularPrice)}</span>
              )}
              <span className="text-xs text-dark-muted">per person</span>
            </div>
            {saving > 0 && (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-success-bg text-success-fg text-xs font-button font-bold px-2.5 py-1">
                You save {formatPrice(saving)}
              </span>
            )}
          </div>

          {/* How it works */}
          <ol className="mt-4 grid grid-cols-3 gap-2 text-center">
            <li className="flex flex-col items-center gap-1">
              <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center"><Wallet size={16} weight="fill" /></span>
              <span className="text-meta leading-tight text-dark">
                Pay {hasAdvance ? <strong>{formatPrice(advanceAmount as number)}</strong> : 'a small'} advance
              </span>
            </li>
            <li className="flex flex-col items-center gap-1">
              <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center"><Lock size={16} weight="fill" /></span>
              <span className="text-meta leading-tight text-dark">Seat locked at <strong>{formatPrice(price)}</strong></span>
            </li>
            <li className="flex flex-col items-center gap-1">
              <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center"><CheckCircle size={16} weight="fill" /></span>
              <span className="text-meta leading-tight text-dark">
                {balance != null ? <>Balance <strong>{formatPrice(balance)}</strong> later</> : 'Pay the rest later'}
              </span>
            </li>
          </ol>

          {/* CTA */}
          <button
            type="button"
            onClick={onContinue}
            className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 group/cta mt-5 w-full flex items-center justify-center gap-2 rounded-lg bg-primary hover:bg-primary-dark active:bg-primary-dark text-white font-button font-bold text-base min-h-[52px] px-5 shadow-warm-lg transition-colors"
          >
            Grab my early-bird seat
            <ArrowRight size={18} weight="bold" className="transition-transform group-hover/cta:translate-x-1" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] mt-2 w-full text-center text-xs font-button font-semibold text-dark-muted hover:text-dark py-2 transition-colors"
          >
            Not now
          </button>
        </div>
      </div>
    </Modal>,
    document.body
  );
}
