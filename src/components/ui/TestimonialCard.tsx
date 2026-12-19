import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Star,
} from '@phosphor-icons/react';
import type { Testimonial } from '../../types/types-index';
import { siteThumbImgProps } from '../../utils/imageUrls';

interface TestimonialCardProps {
  testimonial: Testimonial;
  index?: number;
  // The desktop grid wants each card to fade/drop in on scroll, so this
  // component owns that entrance animation by default. Mobile swipe
  // carousels (Testimonials.tsx, AboutPage.tsx) already wrap this card in
  // their own AnimatePresence + horizontal slide variants — layering this
  // card's own y:30->0 entrance on top of that fought the parent's
  // horizontal motion and made swipes look like the card dropped in from
  // the top instead of sliding left/right. Those carousels pass
  // animateEntrance={false} to opt out and let the parent's slide own the
  // motion entirely.
  animateEntrance?: boolean;
}

// Reviews longer than this are truncated behind a "Read more" toggle so
// cards stay a consistent, scannable height in the grid.
const TRUNCATE_LENGTH = 180;

// Round avatar: the reviewer's photo when there is one, otherwise (or if the
// photo fails to load) a circle with their initial, so an icon is always visible.
function TestimonialAvatar({ name, photo }: { name: string; photo?: string }) {
  const [failed, setFailed] = useState(false);
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
  if (!photo || failed) {
    return (
      <div
        aria-hidden="true"
        className="w-12 h-12 rounded-full flex-shrink-0 flex items-center justify-center bg-primary/10 text-primary font-display font-bold text-lg border-2 border-background-warm"
      >
        {initial}
      </div>
    );
  }
  const { onError, ...imgProps } = siteThumbImgProps(photo);
  return (
    <img
      {...imgProps}
      onError={e => {
        // Let the thumbnail -> original retry run first; show the initial only if that also fails.
        const retried = e.currentTarget.dataset.thumbFallback === '1';
        onError?.(e);
        if (!onError || retried) setFailed(true);
      }}
      alt={name}
      loading="lazy" decoding="async"
      className="w-12 h-12 rounded-full flex-shrink-0 object-cover border-2 border-background-warm"
    />
  );
}

export default function TestimonialCard({ testimonial, index = 0, animateEntrance = true }: TestimonialCardProps) {
  const [expanded, setExpanded] = useState(false);
  const isLong = testimonial.review.length > TRUNCATE_LENGTH;
  const displayedReview =
    isLong && !expanded
      ? `${testimonial.review.slice(0, TRUNCATE_LENGTH).trimEnd()}…`
      : testimonial.review;

  const entranceProps = animateEntrance
    ? {
        initial: { opacity: 0, y: 30 },
        animate: { opacity: 1, y: 0 },
        transition: { delay: index * 0.1, duration: 0.5 },
      }
    : {};

  return (
    <motion.div
      {...entranceProps}
      className="bg-white rounded-xl p-8 shadow-card hover:shadow-card-hover transition-all duration-300 border border-background-warm"
    >
      {/* Stars */}
      <div className="flex gap-1 mb-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            size={16}
            weight="fill"
            aria-hidden="true"
            className={i < testimonial.rating ? 'text-secondary' : 'text-gray-200'}
          />
        ))}
      </div>

      {/* Review */}
      <blockquote className="text-dark-muted text-base leading-relaxed mb-2 italic font-display">
        "{displayedReview}"
      </blockquote>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          className="text-primary text-sm font-semibold hover:text-primary-dark transition-colors mb-4"
        >
          {expanded ? 'Read less' : 'Read more'}
        </button>
      )}
      {!isLong && <div className="mb-6" />}

      {/* Author */}
      <div className="flex items-center gap-4">
        <TestimonialAvatar name={testimonial.name} photo={testimonial.photo} />
        <div>
          <p className="font-semibold text-dark">{testimonial.name}</p>
          {testimonial.destination && (
            <p className="text-sm text-primary">{testimonial.destination}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
