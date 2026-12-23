import { useRef, useState } from 'react';
import { motion, AnimatePresence, animate, useReducedMotion } from 'framer-motion';
import { CaretDown } from '@phosphor-icons/react';
import ItineraryDayPhotos from '../../components/ui/ItineraryDayPhotos';
import { getTripHighlightIcon, getTripHighlightPalette } from '../../constants/tripHighlightIcons';
import type { UpcomingTrip } from '../../types/types-index';
import { getItineraryGridClass } from './tripDetailUtils';
import SectionTitle from '../../components/ui/SectionTitle';

interface TripItinerarySectionProps {
  itinerary: UpcomingTrip['itinerary'];
  startDate?: string;
  expandedItineraryDays: Set<number>;
  toggleItineraryDay: (i: number) => void;
}

// "Sun, 14 Mar" for the given day of the trip; empty when the trip has no usable start date.
function getDayDate(startDate: string | undefined, day: number): string {
  const date = new Date(`${startDate?.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCDate(date.getUTCDate() + day - 1);
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

// The card and the page share one timing, so they move as a single motion.
const GLIDE = { duration: 0.45, ease: [0.4, 0, 0.2, 1] as const };
// Three lines of the description (text-sm with relaxed line height).
const CLOSED_TEXT_HEIGHT = '4.265625rem';
// Space left above the day label for the sticky header and section tabs.
const LABEL_OFFSET = 128;

export default function TripItinerarySection({
  itinerary,
  startDate,
  expandedItineraryDays,
  toggleItineraryDay,
}: TripItinerarySectionProps) {
  // Opening a day scrolls down to its text; closing it puts the card back where it was on screen at the click.
  const openedAt = useRef(new Map<number, number>());
  const scroll = useRef<{ stop: () => void } | null>(null);
  // Days still closing: the three-line ellipsis waits until the text has finished shrinking.
  const [closingDays, setClosingDays] = useState<Set<number>>(new Set());
  const reduceMotion = useReducedMotion();
  const glide = reduceMotion ? { duration: 0 } : GLIDE;

  const scrollSmoothly = (to: number) => {
    scroll.current?.stop();
    const animation = animate(window.scrollY, to, {
      ...glide,
      // 'instant' stops the site's CSS smooth scrolling from lagging behind each frame.
      onUpdate: top => window.scrollTo({ top, behavior: 'instant' }),
    });
    // The reader's own scrolling always wins.
    const stop = () => animation.stop();
    window.addEventListener('wheel', stop, { once: true, passive: true });
    window.addEventListener('touchstart', stop, { once: true, passive: true });
    scroll.current = animation;
  };

  const toggleDay = (i: number, card: HTMLElement | null) => {
    const closing = expandedItineraryDays.has(i);
    setClosingDays(prev => {
      const next = new Set(prev);
      if (closing) next.add(i);
      else next.delete(i);
      return next;
    });
    toggleItineraryDay(i);
    if (!card) return;
    const { top } = card.getBoundingClientRect();
    if (closing) {
      const before = openedAt.current.get(i);
      if (before !== undefined) scrollSmoothly(window.scrollY + top - before);
      return;
    }
    openedAt.current.set(i, top);
    const label = card.querySelector('[data-day-label]');
    if (label) scrollSmoothly(window.scrollY + label.getBoundingClientRect().top - LABEL_OFFSET);
  };

  return (
    <section id="itinerary" className="scroll-mt-44 mb-10 sm:mb-[60px]">
      <SectionTitle
        variant="plain"
        align="center"
        label="Day by day"
        title={`${itinerary.length} Day${itinerary.length !== 1 ? 's' : ''} of Unforgettable Moments`}
        className="px-2"
        titleClassName="mb-6 sm:mb-10"
      />
      <div className={`grid gap-x-6 gap-y-9 sm:gap-y-12 pt-6 items-start ${getItineraryGridClass(itinerary.length)}`}>
        {itinerary.map((day, i) => {
          const meta = getTripHighlightIcon(day.icon);
          const isDayOpen = expandedItineraryDays.has(i);
          const palette = getTripHighlightPalette(i);
          const hasDetails = (day.bullets?.length ?? 0) > 0;
          const hasPhotos = (day.images?.length ?? 0) > 0;
          const dayDate = getDayDate(startDate, day.day);
          return (
            <motion.div
              key={day.day}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: Math.min(i, 8) * 0.07, duration: 0.5 }}
              className="relative"
              data-day
            >
              {/* Circular badge — half in, half out of the card's top edge */}
              <button
                type="button"
                onClick={e => toggleDay(i, e.currentTarget.closest<HTMLElement>('[data-day]'))}
                aria-expanded={isDayOpen}
                aria-label={hasDetails ? `${day.title} - tap for highlights` : day.title}
                className={`absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full flex items-center justify-center shadow-md ring-4 ring-white font-button font-bold text-sm text-white focus:outline-none focus-visible:ring-dark cursor-pointer`}
                style={{ backgroundColor: palette.fg }}
              >
                {meta ? <meta.Icon size={20} color="#fff" strokeWidth={2.25} /> : day.day}
              </button>
              <div className="w-full bg-white border border-background-warm rounded-lg pt-8 pb-4 px-4 shadow-card hover:shadow-card-hover transition-shadow flex flex-col gap-2 text-center">
                {hasPhotos && (
                  <ItineraryDayPhotos
                    images={day.images || []}
                    className="aspect-[4/3] sm:aspect-[16/10] sm:max-h-80 mb-1 lg:aspect-auto lg:max-h-none lg:h-[min(13rem,32svh)]"
                  />
                )}
                <p data-day-label className="text-sm font-semibold text-primary">
                  Day {day.day}{dayDate && `, ${dayDate}`}
                </p>
                <h3 className="font-display font-bold text-dark text-base lg:min-h-[3rem]">{day.title}</h3>
                <div className="flex flex-col gap-2">
                {day.description && (
                  <motion.div
                    initial={false}
                    animate={{ height: isDayOpen || day.description.length <= 120 ? 'auto' : CLOSED_TEXT_HEIGHT }}
                    transition={glide}
                    onAnimationComplete={() => setClosingDays(prev => {
                      if (!prev.has(i)) return prev;
                      const next = new Set(prev);
                      next.delete(i);
                      return next;
                    })}
                    className="overflow-hidden"
                  >
                    <p className={`text-dark-muted text-sm leading-relaxed text-left ${isDayOpen || closingDays.has(i) ? '' : 'line-clamp-3'}`}>{day.description}</p>
                  </motion.div>
                )}
                <AnimatePresence initial={false}>
                  {isDayOpen && hasDetails && (
                    <motion.div
                      key="day-details"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={glide}
                      className="overflow-hidden"
                    >
                      <ul className="text-left space-y-1">
                        {day.bullets!.map((bullet, bi) => (
                          <li key={bi} className="flex items-start gap-2 text-dark-muted text-sm leading-relaxed">
                            <span className="mt-1.5 w-1 h-1 rounded-full bg-primary shrink-0" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>
                </div>
                {/* One clear control for everything hidden: the rest of the text and the highlights. */}
                {(hasDetails || (day.description?.length ?? 0) > 120) && (
                  <button
                    type="button"
                    onClick={e => toggleDay(i, e.currentTarget.closest<HTMLElement>('[data-day]'))}
                    aria-expanded={isDayOpen}
                    className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-background-warm text-sm font-semibold text-primary ${isDayOpen ? 'sticky bottom-24 lg:bottom-3 z-10 bg-white shadow-md' : ''}`}
                  >
                    {isDayOpen ? 'Show less' : 'See full day'}
                    <CaretDown size={16} weight="bold" aria-hidden="true" className={`transition-transform ${isDayOpen ? 'rotate-180' : ''}`} />
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
