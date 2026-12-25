import { useEffect, useRef } from 'react';
import { useChristmas } from '../../hooks/useChristmas';

interface Flake { x: number; y: number; r: number; vy: number; drift: number; phase: number; a: number; crystal: boolean; angle: number; spin: number }

const SPRITE = 64;   // the snowflake is drawn once at this size, then scaled for each flake

/** A six-armed snowflake, drawn once and reused so every frame stays cheap. */
function makeCrystal() {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = SPRITE;
  const c = sprite.getContext('2d');
  if (!c) return sprite;
  c.translate(SPRITE / 2, SPRITE / 2);
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    // One arm with two pairs of side branches.
    c.moveTo(0, 0); c.lineTo(0, -27);
    c.moveTo(-8, -23); c.lineTo(0, -16); c.lineTo(8, -23);
    c.moveTo(-6, -14); c.lineTo(0, -9); c.lineTo(6, -14);
    c.rotate(Math.PI / 3);
  }
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // White, with a faint shadow-card so it can still be seen on the cream page.
  c.strokeStyle = '#ffffff';
  c.lineWidth = 6;
  c.shadowColor = 'rgba(70,100,140,0.6)';
  c.shadowBlur = 4;
  c.stroke();
  return sprite;
}

/**
 * Gentle snowfall drawn on one transparent canvas laid over the page. It never takes taps (pointer-events none),
 * sits under the header, bottom bar and pop-ups, stops while the tab is hidden, and is skipped completely for
 * people who asked their device to reduce motion. All snow is white; a faint shadow-card keeps it visible on the
 * cream page.
 */
export default function SnowFall() {
  const ref = useRef<HTMLCanvasElement>(null);
  const on = useChristmas();

  useEffect(() => {
    if (!on) return;
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const crystal = makeCrystal();
    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;

    const make = (initial: boolean): Flake => ({
      x: Math.random() * w,
      y: initial ? Math.random() * h : -10 - Math.random() * 120,
      r: 0.9 + Math.random() * 1.6,
      vy: 25 + Math.random() * 45,        // pixels per second
      drift: 8 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      a: 0.55 + Math.random() * 0.4,
      crystal: Math.random() < 0.12,      // only a few, picked at random, are shaped snowflakes
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.2,  // radians per second
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = w < 640 ? 32 : w < 1100 ? 48 : 64;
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
        if (f.y - f.r * 3 > h) { Object.assign(f, make(false)); f.x = Math.random() * w; }
        if (f.x < -10) f.x = w + 10; else if (f.x > w + 10) f.x = -10;
        if (f.crystal) {
          f.angle += f.spin * dt;
          const d = 4 + f.r * 3.5; // about 7 to 13 px across
          ctx.save();
          ctx.globalAlpha = 0.4 + f.a * 0.6;   // shaped flakes stay clearly visible
          ctx.translate(f.x, f.y);
          ctx.rotate(f.angle);
          ctx.drawImage(crystal, -d / 2, -d / 2, d, d);
          ctx.restore();
          continue;
        }
        // Soft-edged white dot with a very faint shadow-card at its rim.
        const size = f.r * 1.7;
        const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, size);
        glow.addColorStop(0, `rgba(255,255,255,${f.a})`);
        glow.addColorStop(0.6, `rgba(255,255,255,${f.a})`);
        glow.addColorStop(0.75, `rgba(120,145,180,${f.a * 0.35})`);
        glow.addColorStop(1, 'rgba(120,145,180,0)');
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
  }, [on]);

  if (!on) return null;
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[35] h-full w-full" />;
}
