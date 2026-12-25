import { useLayoutEffect, useRef } from 'react';
import { getDayDate } from '../../utils/itineraryDayDate';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { CaretDown } from '@phosphor-icons/react';
import ItineraryDayPhotos from '../../components/ui/ItineraryDayPhotos';
import { getTripHighlightIcon, getTripHighlightPalette } from '../../constants/tripHighlightIcons';
import type { UpcomingTrip } from '../../types/types-index';
import SectionTitle from '../../components/ui/SectionTitle';

interface TripItinerarySectionProps {
  itinerary: UpcomingTrip['itinerary'];
  startDate?: string;
  expandedItineraryDays: Set<number>;
  toggleItineraryDay: (i: number) => void;
}

export default function TripItinerarySection({
  itinerary,
  startDate,
  expandedItineraryDays,
  toggleItineraryDay,
}: TripItinerarySectionProps) {
  const reduceMotion = useReducedMotion();
  const openable = itinerary.flatMap((day, i) =>
    day.description || day.images?.length || day.bullets?.length ? [i] : [],
  );
  const allOpen = openable.every(i => expandedItineraryDays.has(i));
  const toggleAll = () => {
    openable.filter(i => expandedItineraryDays.has(i) === allOpen).forEach(toggleItineraryDay);
  };
  // Every closed card gets the height of the longest title, across all rows.
  const listRef = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const titles = Array.from(list.querySelectorAll<HTMLElement>('[data-day-title]'));
    const observer = new ResizeObserver(() => {
      list.style.setProperty('--day-title-h', `${Math.max(0, ...titles.map(el => el.offsetHeight))}px`);
    });
    titles.forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [itinerary]);
  // Closing from the bottom of a long day brings its title back into view.
  const showLess = (i: number, card: HTMLElement | null) => {
    toggleItineraryDay(i);
    if (card && card.getBoundingClientRect().top < 128) {
      card.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'instant' : 'smooth' });
    }
  };

  return (
    <section id="itinerary" className="scroll-mt-44 mb-10 sm:mb-[60px]">
      <SectionTitle
        variant="plain"
        align="center"
        label="Day by day"
        title={`${itinerary.length} Day${itinerary.length !== 1 ? 's' : ''} of Unforgettable Moments`}
        className="px-2"
        titleClassName={openable.length > 1 ? 'mb-3' : 'mb-6 sm:mb-10'}
      />
      {openable.length > 1 && (
        <div className="mb-4 flex justify-center sm:mb-6">
          <button type="button" onClick={toggleAll} className="min-h-[44px] cursor-pointer rounded-full border border-primary/25 bg-white px-5 text-sm font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            {allOpen ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
      )}
      {/* Desktop 3 per row, phone 1 per row; none expanded by default. Tap a day for details. */}
      <ol ref={listRef} className={`grid items-start gap-3 ${itinerary.length > 1 ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4' : 'mx-auto max-w-3xl grid-cols-1'}`}>
        {itinerary.map((day, i) => {
          const meta = getTripHighlightIcon(day.icon);
          const palette = getTripHighlightPalette(i);
          const hasPhotos = (day.images?.length ?? 0) > 0;
          const hasBullets = (day.bullets?.length ?? 0) > 0;
          const hasDetails = hasPhotos || hasBullets || Boolean(day.description);
          const isOpen = hasDetails && expandedItineraryDays.has(i);
          const dayDate = getDayDate(startDate, day.day);
          const panelId = `itinerary-day-${day.day}`;
          return (
            <li key={day.day} className="flex flex-col scroll-mt-44 rounded-lg border border-background-warm bg-white shadow-card">
              <button
                type="button"
                onClick={() => toggleItineraryDay(i)}
                disabled={!hasDetails}
                aria-expanded={hasDetails ? isOpen : undefined}
                aria-controls={isOpen ? panelId : undefined}
                className={`flex min-h-[64px] w-full items-center gap-3 rounded-lg p-3 text-left enabled:cursor-pointer sm:p-4 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2`}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-button text-sm font-bold text-white"
                  style={{ backgroundColor: palette.fg }}
                >
                  {meta ? <meta.Icon size={18} color="#fff" strokeWidth={2.25} /> : day.day}
                </span>
                <span className="flex min-h-[var(--day-title-h)] min-w-0 flex-1 flex-col justify-center">
                  <span data-day-title className="block">
                    <span className="block text-xs font-semibold text-primary">
                      Day {day.day}{dayDate && `, ${dayDate}`}
                    </span>
                    <span className="block font-display text-sm font-bold text-dark sm:text-base">{day.title}</span>
                  </span>
                </span>
                {hasDetails && (
                  <CaretDown size={18} weight="bold" aria-hidden="true" className={`shrink-0 text-primary transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                )}
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={panelId}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-3 px-3 pb-4 sm:px-4">
                      {hasPhotos && (
                        <ItineraryDayPhotos images={day.images || []} label={day.title} className="h-40 sm:h-48" />
                      )}
                      {day.description && (
                        <p className="text-body leading-relaxed text-dark-muted">{day.description}</p>
                      )}
                      {hasBullets && (
                        <ul className="space-y-1">
                          {day.bullets!.map((bullet, bi) => (
                            <li key={bi} className="flex items-start gap-2 text-body leading-relaxed text-dark-muted">
                              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              {isOpen && (
                <button
                  type="button"
                  onClick={e => showLess(i, e.currentTarget.closest('li'))}
                  className="sticky bottom-40 z-10 mx-3 mb-3 mt-auto flex min-h-[44px] w-[calc(100%-1.5rem)] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-background-warm bg-white text-sm font-semibold text-primary shadow-card lg:bottom-3 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  Show less
                  <CaretDown size={16} weight="bold" aria-hidden="true" className="rotate-180" />
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
