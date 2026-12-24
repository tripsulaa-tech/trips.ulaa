import { useChristmas } from '../../hooks/useChristmas';

/* One 3.2s loop: wind up, throw, the ball arcs across the bar, the snowman wobbles. */
const CSS = `
@keyframes navplay-arm { 0%,100% { transform: rotate(0deg) } 26% { transform: rotate(-65deg) } 36% { transform: rotate(55deg) } 60% { transform: rotate(0deg) } }
@keyframes navplay-fly { 0%,35% { left: 0; opacity: 0 } 36% { opacity: 1 } 74% { opacity: 1 } 75%,100% { left: 100%; opacity: 0 } }
@keyframes navplay-arc { 0%,35% { transform: translateY(0); animation-timing-function: ease-out } 55% { transform: translateY(-20px); animation-timing-function: ease-in } 75%,100% { transform: translateY(0) } }
@keyframes navplay-hit { 0%,74%,100% { transform: rotate(0deg) } 79% { transform: rotate(10deg) } 85% { transform: rotate(-6deg) } 91% { transform: rotate(3deg) } }
.navplay-arm { transform-origin: 18px 21px; animation: navplay-arm 3.2s ease-in-out infinite }
.navplay-fly { opacity: 0; animation: navplay-fly 3.2s linear infinite }
.navplay-arc { animation: navplay-arc 3.2s linear infinite }
.navplay-hit { transform-origin: 16px 36px; animation: navplay-hit 3.2s ease-in-out infinite }
@media (prefers-reduced-motion: reduce) { .navplay-arm, .navplay-fly, .navplay-arc, .navplay-hit { animation: none } }
`;

/** A child throwing snowballs at a snowman on top of the mobile bottom bar. Must sit inside the (relative) pill. */
export default function NavPlay() {
  const on = useChristmas();
  if (!on) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-full z-[21] -mb-1 h-10">
      <style>{CSS}</style>

      <svg className="absolute bottom-0 left-5" width="32" height="40" viewBox="0 0 32 40">
        <path d="M11 29l-2 9M18 29l2 9" stroke="#3d2010" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M8 31q-1-13 7-13t7 13z" fill="#c62828" />
        <circle cx="15" cy="13" r="7" fill="#f2c29b" />
        <circle cx="18" cy="13" r="1" fill="#2b1a10" />
        <path d="M15.5 16.5q2 1.5 4 0" stroke="#2b1a10" strokeWidth=".9" fill="none" strokeLinecap="round" />
        <path d="M7.5 11q1-9 8-8t7 8z" fill="#1f5c3d" />
        <path d="M7.5 11h15" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="14" cy="3" r="2.6" fill="#fff" />
        <path d="M10 19q5 3 10 0M11 20l-3 7" stroke="#f2b134" strokeWidth="3" fill="none" strokeLinecap="round" />
        <g className="navplay-arm">
          <path d="M18 21l8 3" stroke="#a31f1f" strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="27" cy="24.5" r="2.4" fill="#1f5c3d" />
        </g>
      </svg>

      <div className="absolute bottom-4 left-[3rem] right-[3rem] h-2">
        <div className="navplay-fly absolute top-0">
          <div className="navplay-arc h-[7px] w-[7px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_3px_rgba(60,75,100,0.7)]" />
        </div>
      </div>

      <svg className="absolute bottom-0 right-5 overflow-visible [filter:drop-shadow(0_0_2px_rgba(60,75,100,0.5))]" width="32" height="40" viewBox="0 0 32 40">
        <g className="navplay-hit">
          <circle cx="16" cy="29" r="9" fill="#fff" />
          <circle cx="16" cy="16" r="6.5" fill="#fff" />
          <path d="M11 20.5q5 3 10 0" stroke="#c62828" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <circle cx="13.5" cy="14.5" r="1" fill="#1c120c" />
          <circle cx="18" cy="14.5" r="1" fill="#1c120c" />
          <path d="M15 16.5l-6 1.5 6 1z" fill="#ef7d22" />
          <path d="M10.5 10.5h11M13 10V4h6v6" stroke="#2b1a10" strokeWidth="2" fill="#2b1a10" />
          <circle cx="16" cy="26" r="1" fill="#1c120c" />
          <circle cx="16" cy="30.5" r="1" fill="#1c120c" />
        </g>
      </svg>
    </div>
  );
}
