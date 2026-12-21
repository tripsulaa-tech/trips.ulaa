import { useState } from 'react';
import { motion } from 'framer-motion';
import TripHighlightIconDisplay from '../../components/ui/TripHighlightIconDisplay';
import type { TripHighlightCard } from '../../types/types-index';
import { Heart } from '@phosphor-icons/react';

interface TripHighlightsSectionProps {
  highlightCards: TripHighlightCard[];
  isDesktop: boolean;
  expandedHighlights: Set<number>;
  toggleHighlight: (i: number) => void;
  heartLoved: boolean;
  onHeartLove: (count: number) => void;
}

export default function TripHighlightsSection({
  highlightCards,
  isDesktop,
  expandedHighlights,
  toggleHighlight,
  heartLoved,
  onHeartLove,
}: TripHighlightsSectionProps) {
  // Phones: which swipe card is in view, for the dots and counter.
  const [slide, setSlide] = useState(0);
  const onSwipe = (el: HTMLUListElement) => {
    const step = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
    if (!step) return;
    // The last card can't reach the left edge, so the end of the track counts as the last card.
    const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
    setSlide(atEnd ? highlightCards.length - 1 : Math.round(el.scrollLeft / (step + 12)));
  };

  return (
    <section id="highlights" className="scroll-mt-44">
      <p className="font-script font-normal text-3xl md:text-4xl text-primary text-center mb-2 whitespace-pre-line">
        The little things
      </p>
      <h2 className="font-display text-2xl sm:text-3xl font-bold text-dark mb-2 flex items-center justify-center gap-2 text-center">
        Why You'll Love This Trip
        <button
          type="button"
          onClick={() => onHeartLove(highlightCards.length)}
          aria-pressed={heartLoved}
          aria-label={heartLoved ? "Tap to collapse all reasons" : "Tap to fall in love with this trip"}
          className="relative hidden sm:inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {/* Minimal cue that the heart is tappable, before it's been loved */}
          {!heartLoved && (
            <span className="absolute inset-0 -m-1 rounded-full border border-primary/30 animate-ping" />
          )}
          <motion.span
            className="inline-flex"
            animate={heartLoved ? { scale: [1, 1.2, 1] } : {}}
            transition={heartLoved ? { duration: 0.4, ease: 'easeOut' } : {}}
          >
            <Heart
              size={20}
              className={`-rotate-6 transition-colors duration-300 ${heartLoved ? 'text-pink-500 heart-glow' : 'text-primary'}`}
              fill={heartLoved ? '#ec4899' : 'currentColor'}
              fillOpacity={heartLoved ? 1 : 0.15}
            />
          </motion.span>
        </button>
      </h2>
      <p className="text-center text-dark-muted text-sm sm:text-base mb-3 sm:mb-8">
        Six reasons this trip will stay with you long after it's over.
      </p>
      {/* data-no-swipe / overscroll-x-contain: swiping cards must not switch tabs or go back. */}
      <div className="sm:hidden" data-no-swipe>
        <ul
          onScroll={e => onSwipe(e.currentTarget)}
          aria-label="Reasons to love this trip"
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-px-4 px-4 pb-3"
        >
          {highlightCards.map((card, i) => (
            <li key={i} className="flex w-[82%] shrink-0 snap-start flex-col items-center gap-3 rounded-2xl border border-background-warm bg-white px-5 py-6 text-center shadow-card">
              <TripHighlightIconDisplay icon={card.icon} index={i} filled />
              <h3 className="font-display text-base font-bold leading-snug text-dark">{card.heading}</h3>
              <p className="text-sm leading-relaxed text-dark-muted">{card.description}</p>
            </li>
          ))}
        </ul>
        {highlightCards.length > 1 && (
          <div className="flex items-center justify-center gap-3">
            <div className="flex gap-1.5" aria-hidden="true">
              {highlightCards.map((_, i) => (
                <span key={i} className={`h-2 rounded-full transition-all ${i === slide ? 'w-5 bg-primary' : 'w-2 bg-primary/25'}`} />
              ))}
            </div>
            <span className="text-xs font-semibold tabular-nums text-dark-muted">{slide + 1} of {highlightCards.length}</span>
          </div>
        )}
      </div>
      <div className="hidden sm:flex flex-wrap justify-center sm:divide-x divide-background-warm">
        {highlightCards.map((card, i) => {
          const isOpen = expandedHighlights.has(i);
          return (
            <motion.div
              key={i}
              initial={isDesktop ? { opacity: 0, y: 20 } : false}
              whileInView={isDesktop ? { opacity: 1, y: 0 } : undefined}
              viewport={{ once: true }}
              transition={isDesktop ? { delay: i * 0.07, duration: 0.5 } : undefined}
              className="group flex flex-col items-center text-center gap-1.5 sm:gap-3 px-1.5 sm:px-4 py-2.5 sm:py-5 w-1/3 lg:w-1/6"
            >
              <button
                type="button"
                onClick={() => toggleHighlight(i)}
                aria-expanded={isOpen}
                aria-label={`${card.heading} - tap for details`}
                className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:pointer-events-none"
              >
                {/* Compact icon on phones, full size from sm up */}
                <span className="sm:hidden">
                  <TripHighlightIconDisplay icon={card.icon} index={i} size="sm" filled={isOpen} hoverFill />
                </span>
                <span className="hidden sm:block">
                  <TripHighlightIconDisplay icon={card.icon} index={i} filled={isOpen} hoverFill />
                </span>
              </button>
              <div className="w-full">
                <h3 className="font-display font-bold text-dark text-xs leading-tight sm:text-base sm:leading-normal mb-0.5 sm:mb-1">{card.heading}</h3>
                {isOpen && (
                  <p className="sm:hidden overflow-hidden text-dark-muted text-xs leading-snug">
                    {card.description}
                  </p>
                )}
                <p className="hidden sm:block text-dark-muted text-sm leading-relaxed">{card.description}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
