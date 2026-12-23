import { useEffect, useRef } from 'react';

/** Switch the snow off for the whole site by setting this to false. */
export const SNOW_ON = true;

interface Flake { x: number; y: number; r: number; vy: number; drift: number; phase: number; a: number }

/**
 * Gentle snowfall drawn on one transparent canvas laid over the page. It never takes taps (pointer-events none),
 * sits under the header, bottom bar and pop-ups, stops while the tab is hidden, and is skipped completely for
 * people who asked their device to reduce motion. Each flake has a soft blue-white glow so it still shows on the
 * cream page, and reads as plain white over dark photos.
 */
export default function SnowFall() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!SNOW_ON) return;
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;

    const make = (initial: boolean): Flake => ({
      x: Math.random() * w,
      y: initial ? Math.random() * h : -10,
      r: 1.2 + Math.random() * 2.6,
      vy: 25 + Math.random() * 45,        // pixels per second
      drift: 8 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      a: 0.55 + Math.random() * 0.4,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = w < 640 ? 28 : w < 1100 ? 40 : 50;
      flakes = Array.from({ length: target }, () => make(true));
    };

    const tick = (t: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min((t - (last || t)) / 1000, 0.05);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.phase += dt * 0.9;
        f.x += Math.sin(f.phase) * f.drift * dt;
        if (f.y - f.r > h) { Object.assign(f, make(false)); f.x = Math.random() * w; }
        if (f.x < -10) f.x = w + 10; else if (f.x > w + 10) f.x = -10;
        // Soft-edged flake: a pale blue-white glow that fades out, with no outline.
        const size = f.r * 1.7;
        const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, size);
        glow.addColorStop(0, `rgba(255,255,255,${f.a})`);
        glow.addColorStop(0.5, `rgba(205,220,240,${f.a * 0.75})`);
        glow.addColorStop(1, 'rgba(190,208,232,0)');
        ctx.beginPath();
        ctx.arc(f.x, f.y, size, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();
      }
    };

    const start = () => { if (!frame) { last = 0; frame = requestAnimationFrame(tick); } };
    const stop = () => { if (frame) { cancelAnimationFrame(frame); frame = 0; } };
    const onVisibility = () => (document.hidden ? stop() : start());

    resize();
    start();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (!SNOW_ON) return null;
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[35] h-full w-full" />;
}
