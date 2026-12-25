import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useChristmas } from '../../hooks/useChristmas';

const H = 40;        // canvas height
const BASE = 32;     // y of the bar's top edge inside the canvas
const STEP = 4;      // width of one snow column
const MAX = 13;      // deepest the pile gets
const RADIUS = 30;   // corner radius of the pill
const AIR = 220;     // height of the see-through canvas that thrown snowballs fly in

interface Bit { x: number; y: number; vx: number; vy: number; r: number; life: number; puff: boolean }

/**
 * Snow that settles on top of the mobile bottom bar. Grab a handful with a finger and fling it; changing tabs sweeps it
 * away in the direction of travel. Must sit inside the (relative) pill.
 */
export default function NavSnow({ tab, hidden }: { tab: number; hidden: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const airRef = useRef<HTMLCanvasElement>(null);
  const sweep = useRef<{ dir: number; t: number } | null>(null);
  const prevTab = useRef(tab);
  const isHidden = useRef(hidden);
  const reduce = useReducedMotion();
  const on = useChristmas();

  useEffect(() => { isHidden.current = hidden; }, [hidden]);

  useEffect(() => {
    if (prevTab.current === tab) return;
    sweep.current = { dir: tab > prevTab.current ? 1 : -1, t: 0 };
    prevTab.current = tab;
  }, [tab]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    const air = airRef.current;
    const sky = air?.getContext('2d');
    if (!on || reduce || !canvas || !ctx || !air || !sky) return;

    let w = 0;
    let depth: number[] = [];
    let bits: Bit[] = [];
    let frame = 0;
    let last = 0;
    // The snowball in the finger, and the ones already thrown. y is measured like the pile's canvas.
    let held: { id: number; x: number; y: number; vx: number; vy: number; r: number; t: number } | null = null;
    let balls: { x: number; y: number; vx: number; vy: number; r: number }[] = [];

    // Height of the pill's top edge at x, so the snow hugs the rounded-md ends.
    const edge = (x: number) => {
      const d = Math.max(0, RADIUS - Math.min(x, w - x));
      return BASE + RADIUS - Math.sqrt(RADIUS * RADIUS - d * d);
    };

    const resize = () => {
      const next = canvas.clientWidth;
      if (!next || next === w) return;
      w = next;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      air.width = w * dpr;
      air.height = AIR * dpr;
      sky.setTransform(dpr, 0, 0, dpr, 0, (AIR - H) * dpr);
      depth = new Array(Math.ceil(w / STEP) + 1).fill(0);
    };

    const land = (i: number, amount: number) => {
      for (let k = -3; k <= 3; k++) {
        const j = i + k;
        if (j < 0 || j >= depth.length) continue;
        const x = j * STEP;
        const taper = Math.max(0, Math.min(1, (Math.min(x, w - x) - 8) / 26));
        depth[j] = Math.min(MAX * taper, depth[j] + amount * (1 - Math.abs(k) / 4) * taper);
      }
    };

    const brush = (x: number) => {
      for (let i = 0; i < depth.length; i++) {
        const near = 1 - Math.abs(i * STEP - x) / 22;
        if (near <= 0 || depth[i] < 0.4) continue;
        if (Math.random() < 0.25) {
          bits.push({ x: i * STEP, y: edge(i * STEP) - depth[i], vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 40, r: 1 + Math.random() * 1.6, life: 0.6, puff: true });
        }
        depth[i] *= 1 - near * 0.8;
      }
    };

    const tick = (t: number) => {
      frame = requestAnimationFrame(tick);
      resize();
      if (!w) return;
      const dt = Math.min((t - (last || t)) / 1000, 0.05);
      last = t;

      if (Math.random() < dt * 9) {
        bits.push({ x: Math.random() * w, y: -2, vx: (Math.random() - 0.5) * 8, vy: 16 + Math.random() * 16, r: 1 + Math.random() * 1.4, life: 9, puff: false });
      }

      const s = sweep.current;
      if (s) {
        s.t += dt / 0.55;
        const p = Math.min(s.t, 1);
        const eased = p * p * (3 - 2 * p);
        brush(s.dir > 0 ? eased * w : (1 - eased) * w);
        if (s.t >= 1) sweep.current = null;
      }

      ctx.clearRect(0, 0, w, H);

      // Let neighbouring columns settle into each other so the pile stays soft.
      depth = depth.map((d, i) => d * 0.9 + ((depth[i - 1] ?? d) + (depth[i + 1] ?? d)) * 0.05);

      ctx.beginPath();
      ctx.moveTo(0, edge(0));
      depth.forEach((d, i) => ctx.lineTo(Math.min(i * STEP, w), edge(Math.min(i * STEP, w)) - d));
      for (let x = w; x >= 0; x -= STEP) ctx.lineTo(x, edge(x) + Math.min(2.5, (depth[Math.round(x / STEP)] ?? 0) * 0.4));
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(60,75,100,0.4)';
      ctx.shadowBlur = 6;
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,135,160,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.shadowBlur = 0;

      bits = bits.filter(b => {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.puff) b.vy += 140 * dt;
        else {
          const i = Math.round(b.x / STEP);
          if (b.y >= edge(b.x) - (depth[i] ?? 0)) { land(i, b.r * 1.1); return false; }
        }
        if (b.life <= 0 || b.y > H) return false;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(90,115,150,0.6)';
        ctx.shadowBlur = 2;
        ctx.fill();
        ctx.shadowBlur = 0;
        return true;
      });

      sky.clearRect(0, H - AIR, w, AIR);
      const ball = (x: number, y: number, r: number) => {
        sky.beginPath();
        sky.arc(x, y, r, 0, Math.PI * 2);
        sky.fillStyle = '#ffffff';
        sky.shadowColor = 'rgba(60,75,100,0.6)';
        sky.shadowBlur = 4;
        sky.fill();
      };
      balls = balls.filter(b => {
        b.vy += 700 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < b.r || b.x > w - b.r) { b.x = Math.max(b.r, Math.min(w - b.r, b.x)); b.vx *= -0.6; }
        if (b.vy > 0 && b.y >= edge(b.x) - b.r) {
          // Splat: the snow goes back on the pile and a few bits scatter.
          land(Math.round(b.x / STEP), b.r);
          for (let k = 0; k < 10; k++) {
            bits.push({ x: b.x, y: edge(b.x) - 6, vx: (Math.random() - 0.5) * 140, vy: -30 - Math.random() * 70, r: 1 + Math.random() * 1.6, life: 0.6, puff: true });
          }
          return false;
        }
        ball(b.x, b.y, b.r);
        return true;
      });
      if (held) ball(held.x, held.y, held.r);

      // Only catch touches while there is snow to grab, so the page underneath stays tappable.
      canvas.style.pointerEvents = held || (!isHidden.current && depth.some(d => d > 3)) ? 'auto' : 'none';
    };

    const at = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const grab = (e: PointerEvent) => {
      if (held) return;
      const { x, y } = at(e);
      if ((depth[Math.round(x / STEP)] ?? 0) < 2) return;
      brush(x);
      held = { id: e.pointerId, x, y, vx: 0, vy: 0, r: 5, t: e.timeStamp };
      canvas.setPointerCapture(e.pointerId);
    };
    const drag = (e: PointerEvent) => {
      if (!held || e.pointerId !== held.id) return;
      const { x, y } = at(e);
      const dt = Math.max(8, e.timeStamp - held.t) / 1000;
      held.vx = held.vx * 0.4 + ((x - held.x) / dt) * 0.6;
      held.vy = held.vy * 0.4 + ((y - held.y) / dt) * 0.6;
      // Dragging along the pile rolls up more snow.
      if (y > edge(x) - MAX && (depth[Math.round(x / STEP)] ?? 0) > 2) {
        brush(x);
        held.r = Math.min(11, held.r + 0.3);
      }
      Object.assign(held, { x, y, t: e.timeStamp });
    };
    const release = (e: PointerEvent) => {
      if (!held || e.pointerId !== held.id) return;
      const still = e.timeStamp - held.t > 100;   // paused before letting go: just drop it
      const limit = (v: number) => (still ? 0 : Math.max(-500, Math.min(500, v)));
      balls.push({ x: held.x, y: held.y, vx: limit(held.vx), vy: limit(held.vy), r: held.r });
      held = null;
    };
    // Keep a brushing finger from also swiping between tabs.
    const stop = (e: Event) => e.stopPropagation();
    const touches = ['touchstart', 'touchmove', 'touchend'] as const;
    canvas.addEventListener('pointerdown', grab);
    canvas.addEventListener('pointermove', drag);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    touches.forEach(n => canvas.addEventListener(n, stop, { passive: true }));
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', grab);
      canvas.removeEventListener('pointermove', drag);
      canvas.removeEventListener('pointerup', release);
      canvas.removeEventListener('pointercancel', release);
      touches.forEach(n => canvas.removeEventListener(n, stop));
    };
  }, [reduce, on]);

  if (!on || reduce) return null;
  return (
    <>
      <canvas ref={ref} aria-hidden="true" className="absolute inset-x-0 z-20 w-full touch-none" style={{ top: -BASE, height: H, pointerEvents: 'none' }} />
      <canvas ref={airRef} aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-30 w-full" style={{ top: H - BASE - AIR, height: AIR }} />
    </>
  );
}
