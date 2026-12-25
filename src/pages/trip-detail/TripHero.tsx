import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Button from '../../components/ui/Button';
import PdfDownloadMenu from '../../components/ui/PdfDownloadMenu';
import type { UpcomingTrip, ButtonLabelsConfig } from '../../types/types-index';
import { PLACEHOLDER_IMAGE, formatDateRange, getCoverImageStyle, formatDuration } from '../../utils/utils-index';
import { ArrowLeft, ArrowRight, CaretDown, MapPin, Calendar, Clock, Users, Fire } from '@phosphor-icons/react';
import { useIsPhone } from '../../hooks/useIsPhone';

interface TripHeroProps {
  trip: UpcomingTrip;
  buttonLabels: ButtonLabelsConfig;
  isFull: boolean;
  isAlmostFull: boolean;
  isEarlyBird: boolean;
  isSpecialOffer: boolean;
  // Seats still open. Never shown to visitors as a number.
  seatsLeft: number;
  descriptionExpanded: boolean;
  setDescriptionExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  onBook: () => void;
}

// Keeps a hyphenated word like "Girls-Only" together instead of letting the
// title wrap in the middle of it.
function keepHyphenatedWordsTogether(text: string) {
  return text.split(' ').map((word, i, all) => (
    <span key={i}>
      {word.includes('-') ? <span className="whitespace-nowrap">{word}</span> : word}
      {i < all.length - 1 ? ' ' : ''}
    </span>
  ));
}

// The trip title split over two lines. A "-" only marks the line break when
// it stands apart from its words ("Sri Lanka - Island Escape"); a hyphen
// inside a word ("Girls-Only") is just part of that word. With no manual
// break, the title wraps balanced and its last two words stay together.
function TitleLines({ title }: { title: string }) {
  const hyphenIdx = title.search(/\s-|-\s/);
  const hyphenPos = hyphenIdx === -1 ? -1 : title.indexOf('-', hyphenIdx);
  let firstLine: string;
  let secondLine: string;

  if (hyphenPos !== -1) {
    firstLine = title.slice(0, hyphenPos + 1);
    secondLine = title.slice(hyphenPos + 1).trim();
  } else {
    // No manual break: let the browser wrap (balanced, see the h1), but glue the
    // last two words together so the ending never splits ("Orchard Odyssey").
    const words = title.trim().split(/\s+/);
    firstLine = words.length > 2
      ? `${words.slice(0, -2).join(' ')} ${words[words.length - 2]}\u00A0${words[words.length - 1]}`
      : words.join(' ');
    secondLine = '';
  }

  if (!secondLine) return <>{keepHyphenatedWordsTogether(firstLine)}</>;
  return (
    <>
      {keepHyphenatedWordsTogether(firstLine)}
      <br />
      {keepHyphenatedWordsTogether(secondLine)}
    </>
  );
}

/** Trip Detail hero.
 *
 *  Desktop/tablet (sm+): the banner is shown at full brightness — no side
 *  overlay — so artwork with text baked into it (titles, taglines) is never
 *  dimmed or covered; only its bottom edge fades into the panel below, as on
 *  mobile. All the trip's words sit under it on solid warm brown (the
 *  theme's dark colour), so they stay clearly readable whatever the photo
 *  looks like.
 *
 *  Mobile (<sm): keeps the tall 9:16 banner with the content over its
 *  bottom, as before.
 *
 *  When the banner artwork already contains the title (banner_has_text),
 *  the title isn't drawn again — it stays in the page as screen-reader/SEO
 *  text only. */
export default function TripHero({
  trip,
  buttonLabels,
  isFull,
  isAlmostFull,
  isEarlyBird,
  isSpecialOffer,
  descriptionExpanded,
  setDescriptionExpanded,
  onBook,
}: TripHeroProps) {
  const backLink = (
    <Link
      to="/trips"
      onClick={() => sessionStorage.setItem('ulaa:restoreScroll:/trips', '1')}
      className="inline-flex items-center gap-2 text-white/70 hover:text-white text-sm mb-3 sm:mb-4 transition-colors"
    >
      <ArrowLeft size={16} /> All Trips
    </Link>
  );

  const heading = (
    <h1 className={trip.banner_has_text ? 'sr-only' : 'font-display text-3xl sm:text-4xl lg:text-6xl font-bold text-white mb-3 sm:mb-4 leading-tight'} style={{ textWrap: 'balance' }}>
      <TitleLines title={trip.title} />
    </h1>
  );

  const destination = (
    <div className="flex w-fit items-center gap-2 text-secondary text-sm font-button font-semibold mb-3">
      <MapPin size={14} className="text-contact-location" /> {trip.destination}
    </div>
  );

  const ctas = (
    <div className="flex flex-row flex-wrap items-center gap-2.5 sm:gap-3">
      <Button
        variant="primary"
        size="sm"
        onClick={onBook}
        className="group/btn flex-1 sm:flex-none whitespace-nowrap sm:w-auto !px-3 !py-2 !text-sm !min-h-[44px] sm:!px-8 sm:!py-4 sm:!text-lg sm:!min-h-[56px]"
      >
        {isFull ? buttonLabels.waitlistCta : buttonLabels.primaryCta}
        {!isFull && <ArrowRight size={16} className="transition-transform group-hover/btn:translate-x-1 sm:w-[18px] sm:h-[18px]" />}
      </Button>
      {!trip.hide_pdf_download && (
        <PdfDownloadMenu trip={trip} variant="hero" />
      )}
    </div>
  );

  // Date · duration · seats (· offer badge on sm+).
  const facts = (desktop: boolean) => {
    const icon = desktop ? 'text-secondary' : '';
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-6 text-white/90 text-xs sm:text-sm">
        <span className="flex items-center gap-2"><Calendar size={16} className={icon} /> {formatDateRange(trip.start_date, trip.end_date)}</span>
        <span className="flex items-center gap-2"><Clock size={16} className={icon} /> {formatDuration(trip.duration)}</span>
        {isAlmostFull && !isFull ? (
          <span className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md early-bird-badge-gradient-shift text-white font-button font-semibold text-xs sm:text-sm px-2.5 py-1 sm:px-3 sm:py-1 shadow-warm">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white animate-pulse motion-reduce:animate-none" aria-hidden="true" />
            Filling fast
          </span>
        ) : (
          <span className="flex items-center gap-2"><Users size={16} className={icon} />
            {isFull ? 'Sold out' : `${trip.total_seats} Travellers`}
          </span>
        )}
        {desktop && (isSpecialOffer && trip.special_offer_name ? (
          <span className="offer-badge-gradient-shift flex items-center gap-1.5 text-white text-xs font-button font-bold uppercase tracking-wide px-3 py-1.5 rounded-md shadow-warm">
            {trip.special_offer_name}
          </span>
        ) : isEarlyBird && (
          <span className="offer-gradient-shift inline-flex items-center gap-1.5 text-white text-xs font-button font-bold px-3 py-1.5 rounded-md shadow-warm ring-1 ring-inset ring-white/15">
            <Fire size={14} weight="fill" className="text-gold-300" />
            Early Bird
          </span>
        ))}
      </div>
    );
  };

  // Only the picture for this screen width is rendered: a CSS-hidden <img> still downloads.
  const phone = useIsPhone();

  return (
    <>
      {/* ---------------- Mobile (<sm) ----------------
          Banner box uses the same height as the Home page hero
          (100svh - 10.6rem, min 440px), so both pages match (Admin →
          Add/Edit Trip → Media). With no hero_mobile_image, the landscape
          cover_image is used instead, sized to aspect-[9/8] (the ratio the
          Cover Image Editor's crop is framed at) and anchored to the top,
          with bg-dark filling the rest. */}
      <div className="sm:hidden relative mb-3 min-h-[max(440px,calc(100svh-9.6rem))] flex flex-col overflow-hidden bg-dark">
        {phone && (
          <img
            src={trip.hero_mobile_image || trip.cover_image || PLACEHOLDER_IMAGE}
            fetchPriority="high"
            alt={trip.title}
            className={
              trip.hero_mobile_image
                ? 'absolute inset-0 w-full h-full object-cover'
                : 'absolute inset-x-0 top-0 w-full aspect-[9/8] object-cover'
            }
            style={trip.hero_mobile_image ? undefined : getCoverImageStyle(trip.cover_image_crop)}
          />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,transparent_55%,var(--color-dark)_78%)]" />
        {/* App-style back button floating over the photo (the header is hidden on phones). */}
        <Link
          to="/trips"
          aria-label="Back to all trips"
          onClick={() => sessionStorage.setItem('ulaa:restoreScroll:/trips', '1')}
          className="absolute left-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white"
        >
          <ArrowLeft size={22} />
        </Link>
        <div className="relative w-full flex-1 flex flex-col justify-end px-4 pt-32 pb-8">
          <motion.div className="flex flex-col" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            {heading}
            {destination}
            <div className="mb-5 [body:has([data-sticky-booking-bar])_&]:hidden">{ctas}</div>
            <div className="mb-4">{facts(false)}</div>
          </motion.div>
        </div>
      </div>

      {/* ---------------- Tablet / desktop (sm+) ----------------
          Same frame and height as the Home page hero (100svh - 5.4rem, min 520px):
          the cover photo fills the card and the title, description, buttons and
          trip facts all sit INSIDE it, over a dark fade from the bottom. The card
          grows only if the content (e.g. an expanded description) needs more room. */}
      <div className="hidden sm:flex relative lg:mt-20 mb-5 overflow-hidden bg-dark min-h-[max(520px,calc(100svh-4.4rem))] lg:min-h-[max(520px,calc(100svh-5.4rem))]">
        {!phone && (
          <img
            src={trip.cover_image || PLACEHOLDER_IMAGE}
            fetchPriority="high"
            alt={trip.title}
            className="absolute inset-0 w-full h-full object-cover"
            style={getCoverImageStyle(trip.cover_image_crop)}
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-dark via-dark/75 via-40% to-dark/10" aria-hidden="true" />

        <motion.div
          className="relative z-10 w-full max-w-[84rem] mx-auto px-6 lg:px-8 pt-28 pb-6 lg:pb-8 flex flex-col justify-end"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="grid lg:grid-cols-[minmax(0,1fr)_auto] gap-x-12 gap-y-6 lg:items-end">
            <div className="min-w-0">
              {backLink}
              {heading}
              {destination}
              {trip.description && (
                <div className="max-w-2xl">
                  <p className={`text-white/85 text-base leading-relaxed ${descriptionExpanded ? '' : 'line-clamp-3'}`}>
                    {trip.description}
                  </p>
                  {trip.description.length > 100 && (
                    <button
                      type="button"
                      onClick={() => setDescriptionExpanded(v => !v)}
                      aria-expanded={descriptionExpanded}
                      className="group/more mt-1.5 inline-flex items-center gap-1 text-secondary hover:text-white text-sm font-button font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      {descriptionExpanded ? 'Read less' : 'Read more'}
                      <CaretDown size={14} weight="bold" aria-hidden="true" className={`transition-transform duration-200 ${descriptionExpanded ? 'rotate-180' : 'group-hover/more:translate-y-0.5'}`} />
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="lg:pb-1">{ctas}</div>
          </div>
          <div className="mt-6 pt-5 border-t border-white/15">{facts(true)}</div>
        </motion.div>
      </div>
    </>
  );
}
