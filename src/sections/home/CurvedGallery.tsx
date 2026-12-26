import { useEffect, useRef, useState } from 'react';
import { thumbImgProps } from '../../utils/imageUrls';

const SPEED = 30; // px per second
const GAP = 16;
const PERSPECTIVE = 1000;

/** Photos on the inside of a curve: they drift sideways, turn toward the middle
 *  and grow toward the edges. Swipe or drag to move; hover or focus pauses. */
export default function CurvedGallery({ images, onOpen }: { images: string[]; onOpen: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const offset = useRef(0);
  const paused = useRef(false);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const glide = useRef(0); // distance still to travel after a dot is tapped
  const [active, setActive] = useState(0);
  const [width, setWidth] = useState(0);

  // Phones: cards about the size of the Travel Journal ones, with a gentler curve so they fit.
  const cardWidth = width < 640 ? 232 : 200;
  const depth = width < 640 ? 0.6 : 1.3;
  const step = cardWidth + GAP;
  // Repeat the photos until the loop is wider than the screen, so it wraps out of sight.
  const copies = Math.max(1, Math.ceil((width + step * 3) / (step * images.length)));
  const count = images.length * copies;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const total = step * count;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (!still && !paused.current && !drag.current) offset.current += SPEED * Math.min(now - last, 50) / 1000;
      const move = still ? glide.current : glide.current * Math.min(1, (now - last) / 150);
      offset.current += move;
      glide.current -= move;
      // The photo nearest the middle lights its dot.
      const middle = Math.round((offset.current + total / 2) / step);
      setActive(((middle % images.length) + images.length) % images.length);
      last = now;
      for (let i = 0; i < count; i++) {
        const card = cards.current[i];
        if (!card) continue;
        const x = (((i * step - offset.current) % total) + total) % total - total / 2;
        // Where each edge should land on screen, so the gap between cards never changes.
        const edge = (screen: number) => {
          const t = Math.min(1.05, Math.abs(screen) / (width / 2));
          const z = t * t * cardWidth * depth;
          return { x: screen * (1 - z / PERSPECTIVE), z };
        };
        const left = edge(x - cardWidth / 2);
        const right = edge(x + cardWidth / 2);
        const dx = right.x - left.x;
        const dz = right.z - left.z;
        card.style.transform = `translate(-50%, -50%) translateX(${(left.x + right.x) / 2}px) translateZ(${(left.z + right.z) / 2}px) rotateY(${Math.atan2(-dz, dx)}rad) scaleX(${Math.hypot(dx, dz) / cardWidth})`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [width, step, count, cardWidth, depth, images.length]);

  const endDrag = () => { drag.current = null; };

  // Bring a photo to the middle by the shorter way round.
  const goTo = (index: number) => {
    const n = images.length;
    const at = (offset.current + (step * count) / 2) / step;
    const ahead = (((index - at) % n) + n) % n;
    glide.current = (ahead > n / 2 ? ahead - n : ahead) * step;
  };

  return (
    <>
      <div
        ref={box}
        className="relative h-[22rem] sm:h-[28rem] overflow-clip touch-pan-y select-none cursor-grab active:cursor-grabbing"
        style={{ perspective: `${PERSPECTIVE}px` }}
        onMouseEnter={() => { paused.current = true; }}
        onMouseLeave={() => { paused.current = false; endDrag(); }}
        onFocus={() => { paused.current = true; }}
        onBlur={() => { paused.current = false; }}
        onPointerDown={e => { glide.current = 0; drag.current = { x: e.clientX, moved: false }; dragged.current = false; }}
        onPointerMove={e => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) < 6) return;
          if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
          d.moved = dragged.current = true;
          offset.current -= dx;
          d.x = e.clientX;
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {width > 0 && Array.from({ length: count }, (_, i) => {
          const index = i % images.length;
          const copy = i >= images.length;
          return (
            <button
              key={i}
              ref={el => { cards.current[i] = el; }}
              type="button"
              tabIndex={copy ? -1 : 0}
              aria-hidden={copy || undefined}
              aria-label={`Open photo ${index + 1}`}
              onClick={() => { if (!dragged.current) onOpen(index); }}
              onFocus={e => { if (e.currentTarget.matches(':focus-visible')) offset.current = i * step - (step * count) / 2; }}
              className="absolute left-1/2 top-1/2 h-72 overflow-hidden rounded-lg shadow-card outline-none focus-visible:ring-2 focus-visible:ring-primary"
              style={{ width: cardWidth }}
            >
              <img {...thumbImgProps(images[index])} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
            </button>
          );
        })}
      </div>

      <div className="relative z-10 mt-3 flex justify-center sm:-mt-14">
        {images.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`Show photo ${i + 1}`}
            aria-current={i === active || undefined}
            className="group flex h-8 min-w-6 items-center justify-center px-1 outline-none"
          >
            <span className={`block h-2 rounded-full transition-all duration-200 group-focus-visible:ring-2 group-focus-visible:ring-primary group-focus-visible:ring-offset-2 ${i === active ? 'w-6 bg-primary' : 'w-2 bg-primary/30 group-hover:bg-primary/60'}`} />
          </button>
        ))}
      </div>
    </>
  );
}
