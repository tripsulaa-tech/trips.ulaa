import { useLiveRefresh, PUBLIC_LIVE } from '../../hooks/useLiveRefresh';
import { useState, useEffect, useRef } from 'react';
import SectionTitle from '../../components/ui/SectionTitle';
import TestimonialCard from '../../components/ui/TestimonialCard';
import TestimonialsDesktopSlider from '../../components/ui/TestimonialsDesktopSlider';
import { getTestimonials, getSiteContent } from '../../services/api';
import type { Testimonial, TestimonialsSectionContent } from '../../types/types-index';
import { DEFAULT_TESTIMONIALS_SECTION } from '../../constants/testimonials-section';
import { DEMO_TESTIMONIALS } from '../../dev/demoData';
import SlidePager from '../../components/ui/SlidePager';

/** Phone reviews: a native swipe row, so the card follows the finger, glides and settles on the next one. */
function PhoneReviews({ items }: { items: Testimonial[] }) {
  const row = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  // Distance from one card to the next.
  const step = () => {
    const [a, b] = Array.from(row.current?.children ?? []) as HTMLElement[];
    return a && b ? b.offsetLeft - a.offsetLeft : 0;
  };

  return (
    <div className="md:hidden">
      <div
        ref={row}
        onScroll={e => { const d = step(); if (d) setCurrent(Math.round(e.currentTarget.scrollLeft / d)); }}
        className="flex snap-x snap-mandatory items-start gap-4 overflow-x-auto overscroll-x-contain px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map(t => (
          <div key={t.id} className="w-full shrink-0 snap-center">
            <TestimonialCard testimonial={t} animateEntrance={false} glass />
          </div>
        ))}
      </div>
      <div className="mt-6">
        <SlidePager count={items.length} index={current} onSelect={i => row.current?.scrollTo({ left: step() * i, behavior: 'smooth' })} activeClass="bg-secondary" idleClass="bg-white/30" textClass="text-white/70" />
      </div>
    </div>
  );
}

export default function Testimonials() {
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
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

  // No published testimonials (or the request failed): hide the section
  // instead of showing placeholder reviews.
  if (testimonials.length === 0) return null;

  return (
    <>
    {/* The page flows into the dark section on a curve like the hero's. It sits outside the
        section so the header stays light until the dark area itself reaches it. */}
    <div aria-hidden="true" className="-mb-px bg-dark">
      <svg viewBox="0 0 1440 90" preserveAspectRatio="none" className="block h-10 w-full sm:h-24">
        <path fill="var(--color-background)" d="M0 0H1440V18C1230 4 1080 88 760 72C460 58 250 14 0 62Z" />
      </svg>
    </div>
    <section id="testimonials" data-header-theme="dark" className="scroll-mt-20 relative isolate pt-2 pb-8 px-4 sm:px-6 lg:px-8 bg-dark overflow-hidden">
      {/* Soft colour behind the cards, so the glass has something to blur. */}
      <div aria-hidden="true" className="pointer-events-none absolute -z-10 left-[8%] top-1/3 h-72 w-72 rounded-full bg-secondary/30 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -z-10 right-[8%] bottom-0 h-80 w-80 rounded-full bg-primary/40 blur-3xl" />
      {/* Fades the glow out before the curve below, so there is no hard edge where they meet. */}
      <div aria-hidden="true" className="pointer-events-none absolute -z-10 inset-x-0 bottom-0 h-40 bg-gradient-to-t from-dark to-transparent" />
      <div className="max-w-[84rem] mx-auto">
        <div className="text-center mb-5 sm:mb-6">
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

        {/* Phones: swipe from card to card */}
        <PhoneReviews items={testimonials} />
      </div>
    </section>
    {/* The matching curve back out into Instagram Moments. */}
    <div aria-hidden="true" className="-mt-px bg-dark">
      <svg viewBox="0 0 1440 90" preserveAspectRatio="none" className="block h-10 w-full sm:h-24">
        <path fill="var(--color-background)" d="M0 90H1440V72C1230 86 1080 2 760 18C460 32 250 76 0 28Z" />
      </svg>
    </div>
    </>
  );
}
