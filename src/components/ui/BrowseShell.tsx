import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { TripSearchFilterBar } from './TripSearchFilterBar';
import { SkeletonGrid } from './Skeletons';
import { localSiteImage } from '../../utils/imageUrls';

// Single source of truth for the sticky filter bar's offset — it needs to
// sit exactly below the fixed navbar (Navbar.tsx's `h-20`), on both pages
// that use this shell and on TripQuickNav. Keeping it here (rather than
// each page hand-rolling `sticky top-20`) is what stops that offset from
// drifting out of sync in just one place the next time the navbar's height
// changes.
export const STICKY_FILTER_TOP_CLASS = 'top-16 lg:top-20';

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  month: string;
  onMonthChange: (month: string) => void;
  monthCounts: Record<string, number>;
  showFilters: boolean;
  onToggleFilters: () => void;
}

interface EmptyStateCopy {
  title: string;
  message: string;
}

interface BrowseShellProps<T> {
  hero: {
    image: string;
    imageAlt: string;
    label: string;
    title: string;
    subtitle: string;
    /** Straight-edged photo (no curves) with the search strip below it. */
    flat?: boolean;
  };
  /** Rendered below the search strip (e.g. a stats strip + section intro). */
  beforeFilters?: ReactNode;
  /** Puts `beforeFilters` above the search strip, so the strip sits right over the grid. */
  introFirst?: boolean;
  filters: FilterBarProps;
  /** Backing for the filter bar once it sticks — pages use slightly different tints. */
  filterBarClassName?: string;
  /** Rendered directly below the sticky filter bar, above the grid (e.g. a live special-offer banner). */
  afterFilters?: ReactNode;
  loading: boolean;
  skeletonType: 'trip' | 'album';
  /** The full unfiltered list — used to tell "nothing published yet" apart from "no results for this filter". */
  items: T[];
  filteredItems: T[];
  emptyState: EmptyStateCopy;
  noResultsState: EmptyStateCopy;
  /** Whether a filter is currently active — controls whether "Clear filters" shows in the no-results state. */
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  /** e.g. the bottom-nav tab's live label ("Upcoming" / "Journey"), shown before "Showing N …". */
  countLabel: string;
  /** Singular noun for the count line, e.g. "trip" or "album" — pluralized automatically. */
  countNoun: string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Where an unfilled row of cards sits. Defaults to 'center'. */
  align?: 'left' | 'center';
  /** Grid item key extractor. */
  itemKey: (item: T) => string;
}

export default function BrowseShell<T>({
  hero,
  beforeFilters,
  introFirst = false,
  filters,
  filterBarClassName = 'bg-background',
  afterFilters,
  loading,
  skeletonType,
  items,
  filteredItems,
  emptyState,
  noResultsState,
  hasActiveFilters,
  onClearFilters,
  countLabel,
  countNoun,
  renderItem,
  align = 'center',
  itemKey,
}: BrowseShellProps<T>) {
  // The search strip floats over the hero curve; it gets a page-coloured backing only once it sticks.
  const bar = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const check = () => {
      const el = bar.current;
      if (el) setStuck(el.getBoundingClientRect().top <= parseFloat(getComputedStyle(el).top) + 1);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);

  return (
    <>
      {/* Hero */}
      <div className="pt-16 lg:pt-20">
      <div className="relative h-96 md:h-[28rem] overflow-hidden">
        <img src={localSiteImage(hero.image)} alt={hero.imageAlt} className="w-full h-full object-cover" loading="eager" fetchPriority="high" />
        <div className="absolute inset-0 bg-gradient-to-b from-dark/60 to-dark/80" />
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white pb-8 lg:pb-12 px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <span className="text-secondary font-script font-normal block">{hero.label}</span>
            <h1 className="script-title font-display font-bold mt-3">{hero.title}</h1>
            <p className="text-white/80 mt-3 max-w-xl text-base">{hero.subtitle}</p>
          </motion.div>
        </div>
        {!hero.flat && (
          <>
            {/* The same curves as the home page sections: one flows out of the header, one into the page. */}
            <svg viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 -top-px block h-10 w-full sm:h-24">
              <path fill="var(--color-background)" d="M0 0H1440V18C1230 4 1080 88 760 72C460 58 250 14 0 62Z" />
            </svg>
            <svg viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 -bottom-px block h-10 w-full sm:h-24">
              <path fill="var(--color-background)" d="M0 90H1440V72C1230 86 1080 2 760 18C460 32 250 76 0 28Z" />
            </svg>
          </>
        )}
      </div>
      </div>

      {introFirst && beforeFilters}

      {/* Search & Filters: sitting on the hero image, like the home page strip */}
      <div ref={bar} className={`${stuck ? filterBarClassName : ''} sticky ${STICKY_FILTER_TOP_CLASS} z-30 ${hero.flat ? '' : '-mt-16 lg:-mt-28'} px-4 sm:px-6 lg:px-8 py-3`}>
        <div className={`max-w-[84rem] mx-auto bg-white ${hero.flat ? 'rounded-lg' : 'rounded-3xl lg:rounded-[2rem]'} shadow-[0_10px_28px_rgb(10_23_20/0.12)] p-2.5 sm:p-3`}>
          <TripSearchFilterBar
            search={filters.search}
            onSearchChange={filters.onSearchChange}
            month={filters.month}
            onMonthChange={filters.onMonthChange}
            monthCounts={filters.monthCounts}
            showFilters={filters.showFilters}
            onToggleFilters={filters.onToggleFilters}
          />
        </div>
      </div>

      {!introFirst && beforeFilters}

      {afterFilters}

      {/* Grid */}
      <div className="relative isolate px-4 sm:px-6 lg:px-8 pt-2 pb-6 md:pt-4 md:pb-16">
        <div className="max-w-[84rem] mx-auto">
          {loading ? (
            <SkeletonGrid count={6} type={skeletonType} />
          ) : (
            <div aria-live="polite">
              {items.length === 0 ? (
                <div className="text-center py-24">
                  <p className="font-display text-2xl text-dark-muted">{emptyState.title}</p>
                  <p className="text-body text-dark-muted mt-2">{emptyState.message}</p>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="text-center py-24">
                  <p className="font-display text-2xl text-dark-muted">{noResultsState.title}</p>
                  <p className="text-body text-dark-muted mt-2">{noResultsState.message}</p>
                  {hasActiveFilters && (
                    <button
                      onClick={onClearFilters}
                      className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-primary text-white font-button text-sm font-semibold hover:bg-primary-dark transition-colors"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <p className="text-dark-muted text-base mb-4 md:mb-5">
                    <span className="font-semibold text-primary">{countLabel}</span>{' '}
                    <span className="text-sm sm:text-base">
                      Showing <span className="font-semibold text-dark">{filteredItems.length}</span> {countNoun}
                      {filteredItems.length !== 1 ? 's' : ''}
                    </span>
                  </p>
                  <div className={`flex flex-wrap ${align === 'left' ? 'justify-start' : 'justify-center'} gap-6 md:gap-8`}>
                    {filteredItems.map((item, i) => (
                      <div key={itemKey(item)} className={`grid grid-cols-1 min-w-0 w-full md:w-[calc(50%-1rem)] ${align === 'left' ? 'lg:w-[360px]' : 'lg:w-[calc((100%-4rem)/3)]'}`}>{renderItem(item, i)}</div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
