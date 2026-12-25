import { useLiveRefresh, PUBLIC_LIVE } from '../../hooks/useLiveRefresh';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { PanInfo } from 'framer-motion';
import {
  CaretLeft as ChevronLeft,
  CaretRight as ChevronRight,
} from '@phosphor-icons/react';
import SectionTitle from '../../components/ui/SectionTitle';
import TestimonialCard from '../../components/ui/TestimonialCard';
import TestimonialsDesktopSlider from '../../components/ui/TestimonialsDesktopSlider';
import { getTestimonials, getSiteContent } from '../../services/api';
import type { Testimonial, TestimonialsSectionContent } from '../../types/types-index';
import { DEFAULT_TESTIMONIALS_SECTION } from '../../constants/testimonials-section';
import { DEMO_TESTIMONIALS } from '../../dev/demoData';
import SlidePager from '../../components/ui/SlidePager';

export default function Testimonials() {
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [current, setCurrent] = useState(0);
  const [direction, setDirection] = useState(0);
  const [sectionText, setSectionText] = useState<TestimonialsSectionContent>(DEFAULT_TESTIMONIALS_SECTION);

  // `initial` falls back to the demo set on an error; a later quiet refresh keeps what is on screen.
  const load = (initial: boolean) =>
    Promise.all([
      getTestimonials()
        .then(data => setTestimonials(data.length > 0 ? data : DEMO_TESTIMONIALS))
        .catch(() => { if (initial) setTestimonials(DEMO_TESTIMONIALS); }),
      getSiteContent<TestimonialsSectionContent>('testimonials_section')
        .then(data => { if (data) setSectionText(data); })
        .catch(() => {}),
    ]);
  const refresh = () => load(false);

  useEffect(() => { void load(true); }, []);
  // Live: Admin edits to testimonials / this section's text show at once.
  useLiveRefresh(['testimonials', 'site_content'], refresh, PUBLIC_LIVE);

  const prev = () => {
    setDirection(-1);
    setCurrent(c => Math.max(0, c - 1));
  };
  const next = () => {
    setDirection(1);
    setCurrent(c => Math.min(testimonials.length - 1, c + 1));
  };

  // Elastic bumped up (and a velocity check added) to match the feel of
  // Lightbox.tsx's swipe — dragElastic 0.15 barely let the card move with
  // the finger before snapping only on release, which read as unresponsive.
  const SWIPE_DISTANCE = 50;
  const SWIPE_VELOCITY = 400;
  const handleDragEnd = (_e: unknown, info: PanInfo) => {
    if (info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_VELOCITY) next();
    else if (info.offset.x > SWIPE_DISTANCE || info.velocity.x > SWIPE_VELOCITY) prev();
  };

  const slideVariants = {
    enter: (dir: number) => ({ x: dir > 0 ? 80 : -80, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: dir > 0 ? -80 : 80, opacity: 0 }),
  };

  // No published testimonials (or the request failed): hide the section
  // instead of showing placeholder reviews.
  if (testimonials.length === 0) return null;

  return (
    <section data-header-theme="dark" className="pt-12 pb-12 sm:py-12 px-4 sm:px-6 lg:px-8 bg-dark overflow-hidden">
      <div className="max-w-[84rem] mx-auto">
        <div className="text-center mb-8 sm:mb-16">
          <SectionTitle
            label={sectionText.sub_heading}
            title={sectionText.heading}
            subtitle={sectionText.subheading}
            align="center"
            light
          />
        </div>

        {/* Desktop: grid for up to 3, slides one card at a time when there are more */}
        <TestimonialsDesktopSlider items={testimonials} theme="dark" />

        {/* Mobile carousel — only the active card is rendered, so the
            section height always matches that card, not the tallest one */}
        <div className="md:hidden">
          <div className="overflow-hidden px-2">
            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <motion.div
                key={testimonials[current]?.id}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.6}
                onDragEnd={handleDragEnd}
              >
                {testimonials[current] && (
                  <TestimonialCard testimonial={testimonials[current]} index={0} animateEntrance={false} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
          {/* Controls */}
          <div className="flex items-center justify-center gap-4 mt-6">
            <button
              onClick={prev}
              disabled={current === 0}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-primary text-white flex items-center justify-center disabled:opacity-40 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] min-w-[44px]"
            >
              <ChevronLeft size={20} />
            </button>
            <SlidePager count={testimonials.length} index={current} onSelect={i => { setDirection(i > current ? 1 : -1); setCurrent(i); }} activeClass="bg-secondary" idleClass="bg-white/30" textClass="text-white/70" />
            <button
              onClick={next}
              disabled={current === testimonials.length - 1}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-primary text-white flex items-center justify-center disabled:opacity-40 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] min-w-[44px]"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
