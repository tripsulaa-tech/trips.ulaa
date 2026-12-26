import { useEffect, useRef, useState } from 'react';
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
  /** Frosted glass, for dark sections only. */
  glass?: boolean;
}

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

export default function TestimonialCard({ testimonial, index = 0, animateEntrance = true, glass = false }: TestimonialCardProps) {
  const quote = useRef<HTMLQuoteElement>(null);
  const [open, setOpen] = useState(false);
  // "Show more" appears only when the review is actually cut off.
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const el = quote.current;
    if (!el || open) return;
    const observer = new ResizeObserver(() => setCut(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, testimonial.review]);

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
      className={`rounded-lg p-6 border transition-all duration-300 ${glass
        ? 'bg-white/10 backdrop-blur-xl border-white/20 hover:bg-white/15'
        : 'bg-white border-background-warm shadow-card hover:shadow-card-hover'}`}
    >
      {/* Stars */}
      <div className="flex gap-1 mb-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            size={16}
            weight="fill"
            aria-hidden="true"
            className={i < testimonial.rating ? 'text-secondary' : glass ? 'text-white/25' : 'text-background-warm'}
          />
        ))}
      </div>

      {/* Review */}
      <blockquote ref={quote} className={`text-base leading-relaxed italic font-display ${open ? '' : 'line-clamp-4'} ${glass ? 'text-white/90' : 'text-dark-muted'}`}>
        "{testimonial.review}"
      </blockquote>
      <div className="mb-4">
        {(cut || open) && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className={`min-h-[44px] sm:min-h-[36px] text-sm font-semibold rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary ${glass ? 'text-secondary' : 'text-primary'}`}>
            {open ? 'Show less' : 'Show more'}
          </button>
        )}
      </div>

      {/* Author */}
      <div className="flex items-center gap-4">
        <TestimonialAvatar name={testimonial.name} photo={testimonial.photo} />
        <div>
          <p className={`font-semibold ${glass ? 'text-white' : 'text-dark'}`}>{testimonial.name}</p>
          {testimonial.destination && (
            <p className={`text-body ${glass ? 'text-secondary' : 'text-primary'}`}>{testimonial.destination}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
